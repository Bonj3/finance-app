import argon2 from 'argon2'
import { demoState } from '../../src/seed'
import { PLAN_PRICE_IDR, type PlanId } from '../../src/plans'
import { getPool } from './pool'
import { upsertSnapshot } from '../score-snapshots'

const DEMO_ACCOUNTS: { email: string; name: string; password: string; plan: PlanId }[] = [
  { email: 'demo@ascent.id', name: 'Azlan', password: 'ascent123', plan: 'plus' },
  { email: 'gratis@ascent.id', name: 'Azlan (Gratis)', password: 'ascent123', plan: 'free' },
]

async function seedAccount(account: (typeof DEMO_ACCOUNTS)[number]) {
  const pool = getPool()
  const client = await pool.connect()
  const state = demoState()
  const p = state.profile
  const passwordHash = await argon2.hash(account.password, { type: argon2.argon2id })

  try {
    await client.query('BEGIN')

    const userRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, name, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         updated_at = now()
       RETURNING id`,
      [account.email, account.name, passwordHash]
    )
    const userId = userRes.rows[0].id

    await client.query(
      `INSERT INTO profiles (
         user_id, onboarded, name, skill, skill_demand, hours_per_week,
         assets, debts, debt_payment, est_income, est_essential, budget,
         plan, ai_consent, evidence
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (user_id) DO UPDATE SET
         onboarded = EXCLUDED.onboarded,
         name = EXCLUDED.name,
         skill = EXCLUDED.skill,
         skill_demand = EXCLUDED.skill_demand,
         hours_per_week = EXCLUDED.hours_per_week,
         assets = EXCLUDED.assets,
         debts = EXCLUDED.debts,
         debt_payment = EXCLUDED.debt_payment,
         est_income = EXCLUDED.est_income,
         est_essential = EXCLUDED.est_essential,
         budget = EXCLUDED.budget,
         plan = EXCLUDED.plan,
         ai_consent = EXCLUDED.ai_consent,
         evidence = EXCLUDED.evidence,
         updated_at = now()`,
      [
        userId,
        state.onboarded,
        account.name,
        p.skill,
        p.skillDemand,
        p.hoursPerWeek,
        p.assets,
        p.debts,
        p.debtPayment,
        p.estIncome,
        p.estEssential,
        p.budget,
        account.plan,
        p.aiConsent,
        JSON.stringify(state.evidence),
      ]
    )

    await client.query(
      `UPDATE subscriptions SET status = 'cancelled', cancelled_at = now(), updated_at = now()
       WHERE user_id = $1 AND status = 'active'`,
      [userId]
    )
    if (account.plan === 'plus' || account.plan === 'pro') {
      await client.query(
        `INSERT INTO subscriptions (user_id, plan, status, price_idr, mode, started_at, renews_at)
         VALUES ($1, $2, 'active', $3, 'test', now(), now() + interval '1 month')`,
        [userId, account.plan, PLAN_PRICE_IDR[account.plan]]
      )
    }

    // Reset state awal demo supaya idempoten tiap kali seed:demo dijalankan.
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

    await client.query('COMMIT')
    await upsertSnapshot(userId)
    console.log(`[seed:demo] Akun demo ${account.email} (${account.plan}) siap (${state.txs.length} transaksi).`)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

async function seedDemo() {
  const pool = getPool()
  try {
    for (const account of DEMO_ACCOUNTS) {
      await seedAccount(account)
    }
  } finally {
    await pool.end()
  }
}

seedDemo().catch((err) => {
  console.error('[seed:demo] Gagal:', err)
  process.exit(1)
})
