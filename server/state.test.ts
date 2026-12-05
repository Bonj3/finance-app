import crypto from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupTestSchema } from './test-db'
import { createApp } from './app'
import { resetAuthRateLimit } from './auth'
import { closePool, getPool } from './db/pool'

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
  await setupTestSchema()
}, 30000)

beforeEach(() => {
  resetAuthRateLimit()
})

afterAll(async () => {
  const pool = getPool()
  if (createdEmails.length) {
    await pool.query('DELETE FROM users WHERE email = ANY($1)', [createdEmails])
  }
  await closePool()
})

describe('State, Profile, Transactions & Missions API', () => {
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

  it('mengelola profile, transaksi (filter bulan), generate week, patch mission, reassess, dan GET /api/state', async () => {
    const { agent } = await registerAgent('Andi', 'flow')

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
        plan: 'plus',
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

    // Generate week (3 aksi) + idempoten
    const gen1 = await agent.post('/api/week/generate')
    expect(gen1.status).toBe(201)
    expect(gen1.body.week.missions).toHaveLength(3)

    const gen2 = await agent.post('/api/week/generate')
    expect(gen2.status).toBe(200)
    expect(gen2.body.created).toBe(false)

    // Patch mission (experiment -> done + result)
    const expMission = gen1.body.week.missions.find((m: { kind: string }) => m.kind === 'experiment')
    const patchRes = await agent.patch(`/api/missions/${expMission.id}`).send({
      done: true,
      result: 'support',
    })
    expect(patchRes.status).toBe(200)
    expect(patchRes.body.mission.done).toBe(true)
    expect(patchRes.body.mission.result).toBe('support')

    // Reassess -> week jadi null, masuk history, evidence bergeser
    const reRes = await agent.post('/api/week/reassess')
    expect(reRes.status).toBe(200)
    expect(reRes.body.week).toBeNull()
    expect(reRes.body.history).toHaveLength(1)
    expect(reRes.body.evidence[expMission.hypId]).toBe(12)

    // GET /api/state mengembalikan bentuk State utuh
    const stateRes = await agent.get('/api/state')
    expect(stateRes.status).toBe(200)
    expect(stateRes.body.onboarded).toBe(true)
    expect(stateRes.body.txs).toHaveLength(2)
    expect(stateRes.body.week).toBeNull()
    expect(stateRes.body.history).toHaveLength(1)
    expect(stateRes.body.evidence[expMission.hypId]).toBe(12)
  })

  it('isolasi user_id: pengguna A tidak bisa membaca, mengubah, atau menghapus transaksi dan mission pengguna B', async () => {
    const userA = await registerAgent('Pengguna A', 'usera')
    const userB = await registerAgent('Pengguna B', 'userb')

    // Setup profil & transaksi & mission milik User B
    await userB.agent.put('/api/profile').send({
      onboarded: true,
      profile: {
        skill: 'Akuntansi',
        skillDemand: 'mid',
        hoursPerWeek: 6,
        estIncome: 3000000,
        estEssential: 2000000,
        plan: 'plus',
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
})
