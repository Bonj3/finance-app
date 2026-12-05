import crypto from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupTestSchema } from './test-db'
import { createApp } from './app'
import { resetAuthRateLimit } from './auth'
import { closePool, getPool } from './db/pool'
import { loadServerEnv } from './db/env'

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

describe.skipIf(!hasDatabaseUrl)('State, Profile, Transactions & Missions API', () => {
  it('menolak dashboard metrics untuk akun yang bukan admin (403)', async () => {
    const { agent } = await registerAgent('Bukan admin', 'notadmin')
    const previous = process.env.ADMIN_EMAIL
    process.env.ADMIN_EMAIL = 'admin@ascent.test'
    try {
      expect((await agent.get('/api/admin/metrics')).status).toBe(403)
    } finally {
      if (previous === undefined) delete process.env.ADMIN_EMAIL
      else process.env.ADMIN_EMAIL = previous
    }
  })

  it('menolak endpoint state/profile/transactions/missions tanpa sesi (401)', async () => {
    const [s, p, t, g, m] = await Promise.all([
      request(app).get('/api/state'),
      request(app).get('/api/profile'),
      request(app).get('/api/transactions'),
      request(app).post('/api/week/generate'),
      request(app).patch('/api/missions/00000000-0000-0000-0000-000000000000').send({ done: true }),
    ])
    expect(s.status).toBe(401)
    expect(p.status).toBe(401)
    expect(t.status).toBe(401)
    expect(g.status).toBe(401)
    expect(m.status).toBe(401)
  })

  it('memvalidasi nominal, tanggal, kategori, dan format UUID dengan zod', async () => {
    const { agent } = await registerAgent('Validasi', 'val')

    const negAmt = await agent.post('/api/transactions').send({
      type: 'expense',
      amount: -5000,
      category: 'makan',
      date: '2026-12-01',
    })
    expect(negAmt.status).toBe(400)

    const badDate = await agent.post('/api/transactions').send({
      type: 'expense',
      amount: 15000,
      category: 'makan',
      date: '2026-02-30',
    })
    expect(badDate.status).toBe(400)

    const badCat = await agent.post('/api/transactions').send({
      type: 'expense',
      amount: 15000,
      category: 'gaji',
      date: '2026-12-01',
    })
    expect(badCat.status).toBe(400)

    const badUuid = await agent.put('/api/transactions/bukan-uuid').send({
      type: 'expense',
      amount: 15000,
      category: 'makan',
      date: '2026-12-01',
    })
    expect(badUuid.status).toBe(400)

    const badProfile = await agent.put('/api/profile').send({
      profile: { assets: -100 },
    })
    expect(badProfile.status).toBe(400)
  })

  it('membatasi hypotheses menurut paket, consent, dan kuota 10 panggilan per jam', async () => {
    const { agent, userId } = await registerAgent('AI', 'ai')
    expect((await agent.post('/api/hypotheses').send({})).status).toBe(403)
    expect((await agent.post('/api/subscription').send({ plan: 'plus' })).status).toBe(201)
    expect((await agent.post('/api/hypotheses').send({})).status).toBe(403)
    await agent.put('/api/profile').send({ profile: { aiConsent: true } })
    for (let i = 0; i < 10; i++) {
      await getPool().query(`INSERT INTO ai_outputs (user_id,sig,model,note,hyps,report,generated_at) VALUES ($1,$2,'test','', '[]'::jsonb, '{}'::jsonb, now() - ($3::int * interval '1 minute'))`, [userId, `rate-${i}`, i])
    }
    expect((await agent.post('/api/hypotheses').send({})).status).toBe(429)
  })

  it('menandai mission utama done saat target tercapai dan replaced saat bottleneck berganti', async () => {
    const { agent, userId } = await registerAgent('Misi utama', 'mainmission')
    expect((await agent.post('/api/subscription').send({ plan: 'plus' })).status).toBe(201)
    await agent.put('/api/profile').send({ onboarded: true, profile: { skillDemand: 'mid', estIncome: 2_000_000, estEssential: 800_000, assets: 0 } })
    const activeRes = await getPool().query<{ id: string }>('SELECT id FROM primary_missions WHERE user_id=$1 AND status=$2', [userId, 'active'])
    const firstMission = activeRes.rows[0]
    expect(firstMission).toBeTruthy()
    await agent.post('/api/week/generate')
    await getPool().query("UPDATE primary_missions SET metric_key='cashflow',start_value=-1,target_value=0,bottleneck_id='healthy' WHERE id=$1 AND user_id=$2", [firstMission.id, userId])
    expect((await agent.post('/api/reassess')).status).toBe(200)
    const done = await getPool().query('SELECT status FROM primary_missions WHERE id=$1 AND user_id=$2', [firstMission.id, userId])
    expect(done.rows[0].status).toBe('done')

    const next = await getPool().query<{ id: string }>('SELECT id FROM primary_missions WHERE user_id=$1 AND status=$2', [userId, 'active'])
    expect(next.rows[0]).toBeTruthy()
    await getPool().query("UPDATE primary_missions SET bottleneck_id='healthy',metric_key='emergency_months',start_value=0,target_value=999999 WHERE id=$1 AND user_id=$2", [next.rows[0].id, userId])
    expect((await agent.post('/api/reassess')).status).toBe(200)
    const replaced = await getPool().query('SELECT status FROM primary_missions WHERE id=$1 AND user_id=$2', [next.rows[0].id, userId])
    expect(replaced.rows[0].status).toBe('replaced')
  })

  it('mengelola profile, transaksi (filter bulan), generate week, patch mission, reassess, dan GET /api/state', async () => {
    const { agent, userId } = await registerAgent('Andi', 'flow')
    expect((await agent.post('/api/subscription').send({ plan: 'plus' })).status).toBe(201)

    const profRes = await agent.put('/api/profile').send({
      onboarded: true,
      profile: {
        skill: 'Desain grafis',
        skillDemand: 'mid',
        hoursPerWeek: 8,
        assets: 1500000,
        debts: 0,
        debtPayment: 0,
        estIncome: 3500000,
        estEssential: 2200000,
        budget: 2500000,
      },
    })
    expect(profRes.status).toBe(200)
    expect(profRes.body.onboarded).toBe(true)
    expect(typeof profRes.body.profile.assets).toBe('number')

    const txNov = await agent.post('/api/transactions').send({
      type: 'income',
      amount: 3500000,
      category: 'gaji',
      date: '2026-11-05',
      note: 'Gaji Nov',
    })
    expect(txNov.status).toBe(201)

    const txDec = await agent.post('/api/transactions').send({
      type: 'expense',
      amount: 250000,
      category: 'makan',
      date: '2026-12-02',
      note: 'Makan',
    })
    expect(txDec.status).toBe(201)
    expect(typeof txDec.body.transaction.amount).toBe('number')
    const snapAfterCreate = await agent.get('/api/state')
    expect(snapAfterCreate.body.scores).toHaveLength(1)
    const snapDbCount = await getPool().query('SELECT count(*)::int count, max(score)::float8 score FROM score_snapshots WHERE user_id = $1 AND snap_date = (now() AT TIME ZONE \'Asia/Jakarta\')::date', [userId])
    expect(snapDbCount.rows[0].count).toBe(1)

    // Filter per bulan
    const decList = await agent.get('/api/transactions?month=2026-12')
    expect(decList.status).toBe(200)
    expect(decList.body.transactions).toHaveLength(1)
    expect(decList.body.transactions[0].id).toBe(txDec.body.transaction.id)

    // Update transaksi
    const updTx = await agent.put(`/api/transactions/${txDec.body.transaction.id}`).send({
      type: 'expense',
      amount: 300000,
      category: 'makan',
      date: '2026-12-02',
      note: 'Makan diperbarui',
    })
    expect(updTx.status).toBe(200)
    expect(updTx.body.transaction.amount).toBe(300000)
    const afterUpdateState = await agent.get('/api/state')
    expect(afterUpdateState.body.scores).toHaveLength(1)
    const afterUpdateDb = await getPool().query('SELECT count(*)::int count, max(score)::float8 score, max(expense)::float8 expense FROM score_snapshots WHERE user_id = $1 AND snap_date = (now() AT TIME ZONE \'Asia/Jakarta\')::date', [userId])
    expect(afterUpdateDb.rows[0].count).toBe(1)
    expect(afterUpdateDb.rows[0].score).toBe(afterUpdateState.body.scores[0].score)
    expect(afterUpdateDb.rows[0].expense).toBe(afterUpdateState.body.scores[0].expense)
    expect(afterUpdateState.body.scores[0].score).toBeDefined()

    // Pemilihan lintasan utama tersimpan dalam baris milik user ini.
    const trackRes = await agent.patch('/api/primary-mission/track').send({ track: 'rem_pengeluaran' })
    expect(trackRes.status).toBe(200)
    expect(trackRes.body.primaryMission.track).toBe('rem_pengeluaran')

    // Generate week (3 aksi) + idempoten; aksi pertama berasal dari lintasan aktif.
    const gen1 = await agent.post('/api/week/generate')
    expect(gen1.status).toBe(201)
    expect(gen1.body.week.missions).toHaveLength(3)
    const supportAction = gen1.body.week.missions.find((mission: { actionMetric?: string }) => mission.actionMetric)
    expect(supportAction).toBeTruthy()
    expect(supportAction.actionMetric).toBe('experiments_done')
    const supportLink = await getPool().query('SELECT primary_mission_id FROM missions WHERE id=$1 AND user_id=$2', [supportAction.id, userId])
    expect(supportLink.rows[0].primary_mission_id).toBeTruthy()
    expect(supportAction.plannedAmount).toBeGreaterThanOrEqual(0)

    const gen2 = await agent.post('/api/week/generate')
    expect(gen2.status).toBe(200)
    expect(gen2.body.created).toBe(false)

    if (supportAction.actionMetric !== 'experiments_done') {
      const beforeActionSnap = (await agent.get('/api/state')).body.scores[0].score
      const actionDone = await agent.patch(`/api/missions/${supportAction.id}`).send({ done: true, actualAmount: 10_000 })
      expect(actionDone.status).toBe(200)
      expect(actionDone.body.mission.actualAmount).toBe(10_000)
      const afterActionSnap = await agent.get('/api/state')
      expect(afterActionSnap.body.scores).toHaveLength(1)
      expect(afterActionSnap.body.scores[0].score).toBeDefined()
      expect((await getPool().query('SELECT count(*)::int count FROM events WHERE user_id=$1 AND event_name=$2', [userId, 'action_done'])).rows[0].count).toBe(1)
      expect(typeof beforeActionSnap).toBe('number')
    }

    // Patch mission (experiment -> done + result)
    const expMission = gen1.body.week.missions.find((m: { kind: string }) => m.kind === 'experiment')
    const patchRes = await agent.patch(`/api/missions/${expMission.id}`).send({
      done: true,
      result: 'support',
    })
    expect(patchRes.status).toBe(200)
    expect(patchRes.body.mission.done).toBe(true)
    expect(patchRes.body.mission.result).toBe('support')

    // Reassess menyimpan minggu sebelumnya ke history dan langsung menyusun minggu baru.
    const reRes = await agent.post('/api/week/reassess')
    expect(reRes.status).toBe(200)
    expect(reRes.body.week).not.toBeNull()
    expect(reRes.body.week.missions).toHaveLength(3)
    expect(reRes.body.history).toHaveLength(1)
    expect(reRes.body.evidence[expMission.hypId]).toBe(12)

    // GET /api/state mengembalikan bentuk State utuh
    const stateRes = await agent.get('/api/state')
    expect(stateRes.status).toBe(200)
    expect(stateRes.body.onboarded).toBe(true)
    expect(stateRes.body.txs).toHaveLength(2)
    expect(stateRes.body.week).not.toBeNull()
    expect(stateRes.body.week.missions).toHaveLength(3)
    expect(stateRes.body.history).toHaveLength(1)
    expect(stateRes.body.evidence[expMission.hypId]).toBe(12)
    expect(stateRes.body.scores).toHaveLength(1)
    expect(stateRes.body.scores[0].score).toBeDefined()
  })

  it('isolasi user_id: pengguna A tidak bisa membaca, mengubah, atau menghapus transaksi dan mission pengguna B', async () => {
    const userA = await registerAgent('Pengguna A', 'usera')
    const userB = await registerAgent('Pengguna B', 'userb')

    // Setup profil & transaksi & mission milik User B
    expect((await userB.agent.post('/api/subscription').send({ plan: 'plus' })).status).toBe(201)
    await userB.agent.put('/api/profile').send({
      onboarded: true,
      profile: {
        skill: 'Akuntansi',
        skillDemand: 'mid',
        hoursPerWeek: 6,
        estIncome: 3000000,
        estEssential: 2000000,
      },
    })

    const txBIn = await userB.agent.post('/api/transactions').send({
      type: 'income',
      amount: 3000000,
      category: 'gaji',
      date: '2026-12-01',
      note: 'Gaji User B',
    })
    expect(txBIn.status).toBe(201)

    const txB = await userB.agent.post('/api/transactions').send({
      type: 'expense',
      amount: 175000,
      category: 'belanja',
      date: '2026-12-03',
      note: 'Rahasia User B',
    })
    expect(txB.status).toBe(201)
    const txBId = txB.body.transaction.id as string

    const weekB = await userB.agent.post('/api/week/generate')
    expect(weekB.status).toBe(201)
    const missionBId = weekB.body.week.missions[0].id as string

    // User A tidak bisa membaca data User B lewat GET /api/transactions atau /api/state
    const readTxA = await userA.agent.get('/api/transactions')
    expect(readTxA.status).toBe(200)
    expect(readTxA.body.transactions).toHaveLength(0)

    const readStateA = await userA.agent.get('/api/state')
    expect(readStateA.status).toBe(200)
    expect(readStateA.body.txs).toHaveLength(0)
    expect(readStateA.body.week).toBeNull()
    expect(readStateA.body.scores).toHaveLength(0)
    expect((await userB.agent.get('/api/state')).body.scores.length).toBeGreaterThan(0)

    // User A tidak bisa mengubah atau menghapus transaksi User B
    const putTxA = await userA.agent.put(`/api/transactions/${txBId}`).send({
      type: 'expense',
      amount: 1,
      category: 'makan',
      date: '2026-12-03',
    })
    expect(putTxA.status).toBe(404)

    const delTxA = await userA.agent.delete(`/api/transactions/${txBId}`)
    expect(delTxA.status).toBe(404)

    // User A tidak bisa mengubah mission User B
    const patchMissionA = await userA.agent.patch(`/api/missions/${missionBId}`).send({
      done: true,
      result: 'against',
    })
    expect(patchMissionA.status).toBe(404)

    // Verifikasi data User B tetap utuh
    const readTxB = await userB.agent.get('/api/transactions')
    expect(readTxB.body.transactions).toHaveLength(2)
    expect(readTxB.body.transactions.find((t: { id: string }) => t.id === txBId).amount).toBe(175000)

    const stateB = await userB.agent.get('/api/state')
    expect(stateB.body.week.missions.find((m: { id: string }) => m.id === missionBId).done).toBe(false)
  })

  it('menandai primary mission achieved saat target tercapai dan menaikkan target lewat POST /api/primary-mission/raise-target', async () => {
    const { agent, userId } = await registerAgent('Misi Tercapai', 'achieved')
    await agent.put('/api/profile').send({
      onboarded: true,
      profile: { skillDemand: 'mid', estIncome: 4_000_000, estEssential: 2_000_000, assets: 1_000_000 },
    })

    // Naikkan tabungan hingga 2,5 bulan kebutuhan pokok (>= target 2 bulan) tanpa reassess mingguan.
    await agent.put('/api/profile').send({
      profile: { assets: 5_000_000 },
    })

    const stateRes = await agent.get('/api/state')
    expect(stateRes.status).toBe(200)
    expect(stateRes.body.primaryMission.status).toBe('achieved')
    expect(stateRes.body.primaryMission.achievedAt).toBeTruthy()

    const dbRow = await getPool().query<{ status: string; achieved_at: Date | null }>(
      `SELECT status, achieved_at FROM primary_missions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userId]
    )
    expect(dbRow.rows[0].status).toBe('achieved')
    expect(dbRow.rows[0].achieved_at).not.toBeNull()

    // Naikkan target membuat misi baru 3 bulan dan menandai misi lama done.
    const raised = await agent.post('/api/primary-mission/raise-target')
    expect(raised.status).toBe(200)
    expect(raised.body.primaryMission.status).toBe('active')
    expect(raised.body.primaryMission.targetValue).toBe(3)

    // Jika sudah >= 6 bulan, raise-target menolak di batas aman 6 bulan.
    await agent.put('/api/profile').send({ profile: { assets: 14_000_000 } })
    const capped = await agent.post('/api/primary-mission/raise-target')
    expect(capped.status).toBe(400)
    expect(capped.body.error).toBe('target_max')
  })
})
