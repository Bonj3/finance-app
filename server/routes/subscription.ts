import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { countDiagnosisRuns, hitPaywall, insertEvent } from '../events'
import { PLAN_PRICE_IDR, diagnosisQuotaLabel, isPaidPlan, planLimits } from '../../src/plans'

const SubscribeSchema = z.object({
  plan: z.enum(['plus', 'pro']),
})

const DiagnosisSchema = z.object({
  at: z.string().min(10).optional(),
})

const PaywallHitSchema = z.object({
  feature: z.enum(['ai', 'diagnosis', 'weekly_missions', 'weekly_reassess', 'tracks']),
})

function clockFrom(at: string | undefined) {
  if (process.env.NODE_ENV === 'test' && at) {
    const parsed = new Date(at)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return new Date()
}

export const subscriptionRouter = Router()
subscriptionRouter.use(requireAuth)

subscriptionRouter.get('/', async (req, res) => {
  const userId = req.userId!
  const now = clockFrom(typeof req.query.at === 'string' ? req.query.at : undefined)
  const pool = getPool()
  try {
    const profile = await pool.query<{ plan: string }>('SELECT plan FROM profiles WHERE user_id = $1', [userId])
    const plan = profile.rows[0]?.plan ?? 'free'
    const limits = planLimits(plan)
    const [active, history, tracks, diagnosisUsed] = await Promise.all([
      pool.query(
        `SELECT id, plan, status, price_idr, mode, started_at, renews_at, cancelled_at
         FROM subscriptions WHERE user_id = $1 AND status = 'active' LIMIT 1`,
        [userId]
      ),
      pool.query(
        `SELECT id, plan, status, price_idr, mode, started_at, renews_at, cancelled_at
         FROM subscriptions WHERE user_id = $1 ORDER BY started_at DESC`,
        [userId]
      ),
      pool.query<{ count: number }>(`SELECT count(*)::int AS count FROM primary_missions WHERE user_id = $1 AND status = 'active'`, [userId]),
      countDiagnosisRuns(pool, userId, now),
    ])
    await insertEvent(pool, userId, 'plan_viewed', { plan })
    const used = diagnosisUsed
    res.status(200).json({
      plan,
      subscription: active.rows[0] ?? null,
      quotas: {
        diagnosisUsed: used,
        diagnosisLimit: limits.diagnosisPerMonth,
        diagnosisLabel: diagnosisQuotaLabel(used, limits.diagnosisPerMonth),
        tracksActive: tracks.rows[0]?.count ?? 0,
        tracksLimit: limits.tracks,
        ai: limits.ai,
        weeklyMissions: limits.weeklyMissions,
        weeklyReassess: limits.weeklyReassess,
        monthlyReport: limits.monthlyReport,
        whatIf: limits.whatIf,
        mentor: limits.mentor,
      },
      history: history.rows,
    })
  } catch (err) {
    console.error('[ascent] GET /api/subscription', err)
    res.status(500).json({ error: 'internal' })
  }
})

subscriptionRouter.post('/', async (req, res) => {
  const parsed = SubscribeSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request' })
    return
  }
  const userId = req.userId!
  const plan = parsed.data.plan
  const price = PLAN_PRICE_IDR[plan]
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    await insertEvent(client, userId, 'checkout_started', { plan, mode: 'test', priceIdr: price })
    await client.query(
      `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now(), updated_at = now()
       WHERE user_id = $1 AND status = 'active'`,
      [userId]
    )
    const { rows } = await client.query(
      `INSERT INTO subscriptions (user_id, plan, status, price_idr, mode, started_at, renews_at)
       VALUES ($1, $2, 'active', $3, 'test', now(), now() + interval '1 month')
       RETURNING id, plan, status, price_idr, mode, started_at, renews_at, cancelled_at`,
      [userId, plan, price]
    )
    await client.query(`UPDATE profiles SET plan = $1, updated_at = now() WHERE user_id = $2`, [plan, userId])
    await insertEvent(client, userId, 'plan_activated', { plan, mode: 'test', priceIdr: price, subscriptionId: rows[0].id })
    await client.query('COMMIT')
    res.status(201).json({ subscription: rows[0], plan, mode: 'test' })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/subscription', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

subscriptionRouter.delete('/', async (req, res) => {
  const userId = req.userId!
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now(), updated_at = now()
       WHERE user_id = $1 AND status = 'active'
       RETURNING id, plan`,
      [userId]
    )
    await client.query(`UPDATE profiles SET plan = 'free', updated_at = now() WHERE user_id = $1`, [userId])
    await insertEvent(client, userId, 'plan_cancelled', { previousPlan: rows[0]?.plan ?? null, immediate: true })
    await client.query('COMMIT')
    res.status(200).json({ plan: 'free', cancelled: rows[0] ?? null })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] DELETE /api/subscription', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

subscriptionRouter.post('/paywall-hit', async (req, res) => {
  const parsed = PaywallHitSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request' })
    return
  }
  try {
    await hitPaywall(getPool(), req.userId!, parsed.data.feature)
    res.status(201).json({ ok: true })
  } catch (err) {
    console.error('[ascent] POST /api/subscription/paywall-hit', err)
    res.status(500).json({ error: 'internal' })
  }
})

export const diagnosisRouter = Router()
diagnosisRouter.use(requireAuth)

diagnosisRouter.post('/', async (req, res) => {
  const parsed = DiagnosisSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request' })
    return
  }
  const userId = req.userId!
  const now = clockFrom(parsed.data.at)
  const pool = getPool()
  try {
    const profile = await pool.query<{ plan: string }>('SELECT plan FROM profiles WHERE user_id = $1', [userId])
    const plan = profile.rows[0]?.plan ?? 'free'
    const limits = planLimits(plan)
    const used = await countDiagnosisRuns(pool, userId, now)
    if (limits.diagnosisPerMonth != null && used >= limits.diagnosisPerMonth) {
      await hitPaywall(pool, userId, 'diagnosis')
      res.status(403).json({ error: 'plan_required', feature: 'diagnosis' })
      return
    }
    await insertEvent(pool, userId, 'diagnosis_run', { plan }, now)
    const nextUsed = used + 1
    res.status(200).json({
      ok: true,
      diagnosisUsed: nextUsed,
      diagnosisLimit: limits.diagnosisPerMonth,
      diagnosisLabel: diagnosisQuotaLabel(nextUsed, limits.diagnosisPerMonth),
    })
  } catch (err) {
    console.error('[ascent] POST /api/diagnosis', err)
    res.status(500).json({ error: 'internal' })
  }
})

export function requirePaidPlan(plan: string) {
  return isPaidPlan(plan)
}
