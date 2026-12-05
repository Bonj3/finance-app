import crypto from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupTestSchema } from './test-db'
import { createApp } from './app'
import { resetAuthRateLimit } from './auth'
import { closePool, getPool } from './db/pool'
import { loadServerEnv } from './db/env'
import { PLAN_PRICE_IDR } from '../src/plans'

loadServerEnv()
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL)

const app = createApp()
const createdEmails: string[] = []

function uniqueEmail(prefix: string) {
  const email = `${prefix}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}@ascent.test`.toLowerCase()
  createdEmails.push(email)
  return email
}

async function registerAgent(name: string, prefix: string) {
  const agent = request.agent(app)
  const email = uniqueEmail(prefix)
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  })
  expect(res.status).toBe(201)
  return { agent, userId: res.body.user.id as string, email }
}

beforeAll(async () => {
  if (hasDatabaseUrl) await setupTestSchema()
}, 90000)

beforeEach(() => {
  resetAuthRateLimit()
})

afterAll(async () => {
  if (!hasDatabaseUrl) return
  const pool = getPool()
  if (createdEmails.length) {
    await pool.query('DELETE FROM users WHERE email = ANY($1)', [createdEmails])
  }
  await closePool()
})

describe.skipIf(!hasDatabaseUrl)('Subscriptions & Plan Enforcement API', () => {
  it('membatasi kuota diagnosis penuh free (1 per bulan kalender Jakarta) dan reset di bulan berikutnya', async () => {
    const { agent, userId } = await registerAgent('Diagnosis Quota', 'diagquota')

    const first = await agent.post('/api/diagnosis').send({ at: '2026-12-05T10:00:00+07:00' })
    expect(first.status).toBe(200)
    expect(first.body.diagnosisUsed).toBe(1)
    expect(first.body.diagnosisLabel).toBe('1 dari 1 diagnosis bulan ini terpakai')

    const second = await agent.post('/api/diagnosis').send({ at: '2026-12-20T22:00:00+07:00' })
    expect(second.status).toBe(403)
    expect(second.body.error).toBe('plan_required')

    const nextMonth = await agent.post('/api/diagnosis').send({ at: '2027-01-01T00:05:00+07:00' })
    expect(nextMonth.status).toBe(200)
    expect(nextMonth.body.diagnosisUsed).toBe(1)

    const events = await getPool().query<{ event_name: string; payload: { feature?: string } }>(
      `SELECT event_name, payload FROM events WHERE user_id = $1 AND event_name IN ('diagnosis_run', 'paywall_hit') ORDER BY created_at ASC`,
      [userId]
    )
    expect(events.rows.filter((r) => r.event_name === 'diagnosis_run')).toHaveLength(2)
    expect(events.rows.some((r) => r.event_name === 'paywall_hit' && r.payload.feature === 'diagnosis')).toBe(true)
  })

  it('menolak analisis AI, misi mingguan, dan reassess di paket free dengan 403 plan_required dan mencatat paywall_hit', async () => {
    const { agent, userId } = await registerAgent('Free Paywall', 'freepay')
    await agent.put('/api/profile').send({ onboarded: true, profile: { aiConsent: true, estIncome: 3_000_000, estEssential: 2_000_000 } })

    const aiRes = await agent.post('/api/hypotheses').send({})
    expect(aiRes.status).toBe(403)
    expect(aiRes.body.error).toBe('plan_required')

    const saveAiRes = await agent.post('/api/ai').send({
      sig: 'sig-test',
      model: 'grok-test',
      note: 'test',
      hyps: [{ id: 'skill', title: 'Test', confidence: 50, basis: ['a'], unknowns: ['b'] }],
      report: { accepted: 1, adjusted: [], rejected: [] },
    })
    expect(saveAiRes.status).toBe(403)
    expect(saveAiRes.body.error).toBe('plan_required')

    const weekRes = await agent.post('/api/week/generate')
    expect(weekRes.status).toBe(403)
    expect(weekRes.body.error).toBe('plan_required')

    const reassessRes = await agent.post('/api/reassess')
    expect(reassessRes.status).toBe(403)
    expect(reassessRes.body.error).toBe('plan_required')

    const paywalls = await getPool().query<{ feature: string }>(
      `SELECT payload->>'feature' AS feature FROM events WHERE user_id = $1 AND event_name = 'paywall_hit'`,
      [userId]
    )
    const features = paywalls.rows.map((r) => r.feature)
    expect(features).toContain('ai')
    expect(features).toContain('weekly_missions')
    expect(features).toContain('weekly_reassess')
  })

  it('membatasi jumlah lintasan aktif per paket (free 1, plus/pro 3)', async () => {
    const { agent, userId } = await registerAgent('Track Limit', 'tracklimit')
    await agent.put('/api/profile').send({
      onboarded: true,
      profile: { skillDemand: 'mid', estIncome: 3_000_000, estEssential: 2_000_000, assets: 0 },
    })

    // Sudah ada 1 lintasan aktif dari onboarding (dana_darurat); lintasan kedua harus ditolak untuk free.
    const secondFree = await agent.patch('/api/primary-mission/track').send({ track: 'rem_pengeluaran' })
    expect(secondFree.status).toBe(409)
    expect(secondFree.body.error).toBe('track_limit')

    const paywallRes = await getPool().query(
      `SELECT count(*)::int AS count FROM events WHERE user_id = $1 AND event_name = 'paywall_hit' AND payload->>'feature' = 'tracks'`,
      [userId]
    )
    expect(paywallRes.rows[0].count).toBe(1)

    // Upgrade ke Plus membuka hingga 3 lintasan aktif.
    expect((await agent.post('/api/subscription').send({ plan: 'plus' })).status).toBe(201)
    expect((await agent.patch('/api/primary-mission/track').send({ track: 'rem_pengeluaran' })).status).toBe(200)
    expect((await agent.patch('/api/primary-mission/track').send({ track: 'naikkan_penghasilan' })).status).toBe(200)

    const activeTracks = await getPool().query<{ count: number }>(
      `SELECT count(*)::int AS count FROM primary_missions WHERE user_id = $1 AND status IN ('active', 'achieved')`,
      [userId]
    )
    expect(activeTracks.rows[0].count).toBe(3)
  })

  it('tidak mengizinkan perubahan plan melalui PATCH atau PUT /api/profile', async () => {
    const { agent } = await registerAgent('No Profile Plan', 'noplan')

    const patchRes = await agent.patch('/api/profile').send({ profile: { name: 'Budi', plan: 'pro' } })
    expect(patchRes.status).toBe(200)
    expect(patchRes.body.profile.name).toBe('Budi')
    expect(patchRes.body.profile.plan).toBe('free')

    const putRes = await agent.put('/api/profile').send({ profile: { plan: 'plus' } })
    expect(putRes.status).toBe(200)
    expect(putRes.body.profile.plan).toBe('free')
  })

  it('mengelola siklus langganan uji (GET, POST plus/pro, satu langganan aktif, DELETE ke free, dan event)', async () => {
    const { agent, userId } = await registerAgent('Sub Lifecycle', 'sublife')
    const pool = getPool()

    const getFree = await agent.get('/api/subscription')
    expect(getFree.status).toBe(200)
    expect(getFree.body.plan).toBe('free')
    expect(getFree.body.subscription).toBeNull()
    expect(getFree.body.quotas.tracksLimit).toBe(1)

    const subPlus = await agent.post('/api/subscription').send({ plan: 'plus' })
    expect(subPlus.status).toBe(201)
    expect(subPlus.body.plan).toBe('plus')
    expect(subPlus.body.mode).toBe('test')
    expect(subPlus.body.subscription.price_idr).toBe(PLAN_PRICE_IDR.plus)

    const subPro = await agent.post('/api/subscription').send({ plan: 'pro' })
    expect(subPro.status).toBe(201)
    expect(subPro.body.plan).toBe('pro')
    expect(subPro.body.subscription.price_idr).toBe(PLAN_PRICE_IDR.pro)

    // Hanya boleh ada 1 baris langganan aktif di DB (partial unique index).
    const activeRows = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM subscriptions WHERE user_id = $1 AND status = 'active'`,
      [userId]
    )
    expect(activeRows.rows[0].count).toBe(1)
    await expect(
      pool.query(`INSERT INTO subscriptions (user_id, plan, status, price_idr) VALUES ($1, 'plus', 'active', 25000)`, [userId])
    ).rejects.toThrow()

    const getPro = await agent.get('/api/subscription')
    expect(getPro.status).toBe(200)
    expect(getPro.body.plan).toBe('pro')
    expect(getPro.body.subscription.plan).toBe('pro')
    expect(getPro.body.history).toHaveLength(2)
    expect(getPro.body.quotas.monthlyReport).toBe(true)
    expect(getPro.body.quotas.whatIf).toBe(true)
    expect(getPro.body.quotas.mentor).toBe('soon')

    const delRes = await agent.delete('/api/subscription')
    expect(delRes.status).toBe(200)
    expect(delRes.body.plan).toBe('free')

    const stateAfter = await agent.get('/api/state')
    expect(stateAfter.body.profile.plan).toBe('free')

    const events = await pool.query<{ event_name: string }>(
      `SELECT event_name FROM events WHERE user_id = $1`,
      [userId]
    )
    const names = events.rows.map((r) => r.event_name)
    expect(names).toContain('plan_viewed')
    expect(names).toContain('checkout_started')
    expect(names).toContain('plan_activated')
    expect(names).toContain('plan_cancelled')
  })

  it('menolak /api/subscription tanpa sesi dan mendukung alur checkout end-to-end serta paywall-hit', async () => {
    expect((await request(app).get('/api/subscription')).status).toBe(401)
    expect((await request(app).post('/api/subscription').send({ plan: 'plus' })).status).toBe(401)
    expect((await request(app).post('/api/subscription/paywall-hit').send({ feature: 'ai' })).status).toBe(401)

    const { agent, userId } = await registerAgent('Checkout E2E', 'checkoute2e')

    const paywallRes = await agent.post('/api/subscription/paywall-hit').send({ feature: 'weekly_missions' })
    expect(paywallRes.status).toBe(201)

    const viewed = await agent.get('/api/subscription')
    expect(viewed.status).toBe(200)
    expect(viewed.body.plan).toBe('free')

    const activated = await agent.post('/api/subscription').send({ plan: 'plus' })
    expect(activated.status).toBe(201)
    expect(activated.body.plan).toBe('plus')

    const stateAfter = await agent.get('/api/state')
    expect(stateAfter.status).toBe(200)
    expect(stateAfter.body.profile.plan).toBe('plus')
    expect(stateAfter.body.subscriptions).toHaveLength(1)
    expect(stateAfter.body.subscriptions[0].status).toBe('active')
    expect(stateAfter.body.subscriptions[0].mode).toBe('test')

    const events = await getPool().query<{ event_name: string }>(
      `SELECT event_name FROM events WHERE user_id = $1`,
      [userId]
    )
    const names = events.rows.map((r) => r.event_name)
    expect(names).toContain('paywall_hit')
    expect(names).toContain('plan_viewed')
    expect(names).toContain('checkout_started')
    expect(names).toContain('plan_activated')
  })
})
