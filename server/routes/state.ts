import { Router } from 'express'
import type { Pool, PoolClient } from 'pg'
import { z } from 'zod'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { emptyState, type AiResult, type HypId, type Mission, type Profile, type State, type Tx, type Week } from '../../src/lib'
import { demoState } from '../../src/seed'

type Queryable = Pick<Pool | PoolClient, 'query'>

interface ProfileRow {
  onboarded: boolean
  name: string
  skill: string
  skill_demand: Profile['skillDemand']
  hours_per_week: number
  assets: number
  debts: number
  debt_payment: number
  est_income: number
  est_essential: number
  budget: number
  plan: Profile['plan']
  ai_consent: boolean
  evidence: Partial<Record<HypId, number>> | null
}

interface TxRow {
  id: string
  type: Tx['type']
  amount: number
  category: string
  tx_date: string
  note: string | null
}

interface MissionRow {
  id: string
  week_start: string
  hyp_id: HypId
  kind: Mission['kind']
  title: string
  detail: string
  done: boolean
  result: Mission['result'] | null
  is_current: boolean
}

interface AiRow {
  sig: string
  generated_at: Date | string
  model: string
  note: string
  hyps: AiResult['hyps']
  report: AiResult['report']
}

export function mapProfileRow(row: ProfileRow | undefined): {
  onboarded: boolean
  profile: Profile
  evidence: Partial<Record<HypId, number>>
} {
  if (!row) {
    return { onboarded: false, profile: { ...emptyState.profile }, evidence: {} }
  }
  return {
    onboarded: row.onboarded,
    profile: {
      name: row.name,
      skill: row.skill,
      skillDemand: row.skill_demand,
      hoursPerWeek: Number(row.hours_per_week),
      assets: Number(row.assets),
      debts: Number(row.debts),
      debtPayment: Number(row.debt_payment),
      estIncome: Number(row.est_income),
      estEssential: Number(row.est_essential),
      budget: Number(row.budget),
      plan: row.plan,
      aiConsent: row.ai_consent,
    },
    evidence: row.evidence ?? {},
  }
}

export function mapTxRow(row: TxRow): Tx {
  return {
    id: row.id,
    type: row.type,
    amount: Number(row.amount),
    category: row.category,
    date: row.tx_date,
    ...(row.note ? { note: row.note } : {}),
  }
}

export function mapMissionRow(row: MissionRow): Mission {
  return {
    id: row.id,
    hypId: row.hyp_id,
    kind: row.kind,
    title: row.title,
    detail: row.detail,
    done: row.done,
    ...(row.result ? { result: row.result } : {}),
  }
}

export function groupMissionHistory(rows: MissionRow[]): Week[] {
  const byStart = new Map<string, Mission[]>()
  for (const r of rows) {
    const list = byStart.get(r.week_start)
    const m = mapMissionRow(r)
    if (list) list.push(m)
    else byStart.set(r.week_start, [m])
  }
  return Array.from(byStart.entries()).map(([start, missions]) => ({ start, missions }))
}

/** Memuat State lengkap milik userId dari Postgres. Semua query selalu difilter user_id. */
export async function loadUserState(db: Queryable, userId: string): Promise<State> {
  const qProf = () =>
    db.query<ProfileRow>(
      `SELECT onboarded, name, skill, skill_demand, hours_per_week, assets, debts,
              debt_payment, est_income, est_essential, budget, plan, ai_consent, evidence
       FROM profiles
       WHERE user_id = $1`,
      [userId]
    )
  const qTx = () =>
    db.query<TxRow>(
      `SELECT id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note
       FROM transactions
       WHERE user_id = $1
       ORDER BY tx_date DESC, created_at DESC`,
      [userId]
    )
  const qMission = () =>
    db.query<MissionRow>(
      `SELECT id, to_char(week_start, 'YYYY-MM-DD') AS week_start, hyp_id, kind, title, detail, done, result, is_current
       FROM missions
       WHERE user_id = $1
       ORDER BY week_start ASC, created_at ASC`,
      [userId]
    )
  const qAi = () =>
    db.query<AiRow>(
      `SELECT sig, generated_at, model, note, hyps, report
       FROM ai_outputs
       WHERE user_id = $1
       ORDER BY generated_at DESC
       LIMIT 1`,
      [userId]
    )

  const isPool = 'totalCount' in db
  const [profRes, txRes, missionRes, aiRes] = isPool
    ? await Promise.all([qProf(), qTx(), qMission(), qAi()])
    : [await qProf(), await qTx(), await qMission(), await qAi()]

  const { onboarded, profile, evidence } = mapProfileRow(profRes.rows[0])
  const txs = txRes.rows.map(mapTxRow)

  const currentRows = missionRes.rows.filter((r) => r.is_current)
  const pastRows = missionRes.rows.filter((r) => !r.is_current)
  const week: Week | null = currentRows.length
    ? { start: currentRows[0].week_start, missions: currentRows.map(mapMissionRow) }
    : null
  const history = groupMissionHistory(pastRows)

  const aiRow = aiRes.rows[0]
  const ai: AiResult | null = aiRow
    ? {
        sig: aiRow.sig,
        at: aiRow.generated_at instanceof Date ? aiRow.generated_at.toISOString() : String(aiRow.generated_at),
        model: aiRow.model,
        note: aiRow.note,
        hyps: aiRow.hyps,
        report: aiRow.report,
      }
    : null

  return { onboarded, profile, txs, week, history, evidence, ai }
}

const SaveAiSchema = z.object({
  sig: z.string().min(1).max(64),
  at: z.string().min(1).max(64).optional(),
  model: z.string().max(120),
  note: z.string().max(500),
  hyps: z
    .array(
      z.object({
        id: z.enum(['skill', 'access', 'time', 'habit', 'leak', 'debt']),
        title: z.string().max(200),
        confidence: z.number().finite(),
        basis: z.array(z.string().max(300)).max(6),
        unknowns: z.array(z.string().max(300)).max(6),
        insight: z.string().max(500).optional(),
        source: z.enum(['ai', 'rule']).optional(),
      })
    )
    .min(1)
    .max(6),
  report: z.object({
    accepted: z.number().int().min(0),
    adjusted: z.array(z.string()),
    rejected: z.array(z.object({ id: z.string(), reason: z.string() })),
  }),
})

export const stateRouter = Router()

stateRouter.use(requireAuth)

stateRouter.get('/state', async (req, res) => {
  try {
    const state = await loadUserState(getPool(), req.userId!)
    res.status(200).json(state)
  } catch (err) {
    console.error('[ascent] GET /api/state', err)
    res.status(500).json({ error: 'internal' })
  }
})

stateRouter.post('/state/reset-demo', async (req, res) => {
  if (req.user?.email !== 'demo@ascent.id') {
    res.status(403).json({ error: 'forbidden' })
    return
  }

  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()
  const state = demoState()
  const p = state.profile

  try {
    await client.query('BEGIN')
    await client.query(
      `UPDATE profiles
       SET onboarded = $2, name = $3, skill = $4, skill_demand = $5, hours_per_week = $6,
           assets = $7, debts = $8, debt_payment = $9, est_income = $10, est_essential = $11,
           budget = $12, plan = $13, ai_consent = $14, evidence = $15, updated_at = now()
       WHERE user_id = $1`,
      [
        userId,
        state.onboarded,
        p.name,
        p.skill,
        p.skillDemand,
        p.hoursPerWeek,
        p.assets,
        p.debts,
        p.debtPayment,
        p.estIncome,
        p.estEssential,
        p.budget,
        p.plan,
        p.aiConsent,
        JSON.stringify(state.evidence),
      ]
    )

    await client.query('DELETE FROM transactions WHERE user_id = $1', [userId])
    await client.query('DELETE FROM missions WHERE user_id = $1', [userId])
    await client.query('DELETE FROM ai_outputs WHERE user_id = $1', [userId])

    for (const tx of state.txs) {
      await client.query(
        `INSERT INTO transactions (user_id, type, amount, category, tx_date, note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, tx.type, tx.amount, tx.category, tx.date, tx.note ?? null]
      )
    }

    const fresh = await loadUserState(client, userId)
    await client.query('COMMIT')
    res.status(200).json(fresh)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/state/reset-demo', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

stateRouter.post('/ai', async (req, res) => {
  const parsed = SaveAiSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request' })
    return
  }

  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()
  const d = parsed.data

  try {
    await client.query('BEGIN')
    await client.query(
      `INSERT INTO ai_outputs (user_id, sig, model, note, hyps, report, generated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
      [
        userId,
        d.sig,
        d.model,
        d.note,
        JSON.stringify(d.hyps),
        JSON.stringify(d.report),
        d.at ? new Date(d.at) : new Date(),
      ]
    )
    await client.query('UPDATE profiles SET ai_consent = true, updated_at = now() WHERE user_id = $1', [userId])
    await client.query('COMMIT')
    res.status(201).json({ ok: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/ai', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

stateRouter.delete('/ai', async (req, res) => {
  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM ai_outputs WHERE user_id = $1', [userId])
    await client.query('UPDATE profiles SET ai_consent = false, updated_at = now() WHERE user_id = $1', [userId])
    await client.query('COMMIT')
    res.status(200).json({ ok: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] DELETE /api/ai', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})
