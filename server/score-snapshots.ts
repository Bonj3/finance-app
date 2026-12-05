import { computeMetrics, detectBottlenecks } from '../src/engine'
import { computeScore, toBreakdownJson } from '../src/score'
import { getPool } from './db/pool'
import { loadUserState } from './routes/state'
import type { Pool, PoolClient } from 'pg'

type Db = Pick<Pool | PoolClient, 'query'>

/** Membuat atau memperbarui satu snapshot per pengguna per hari lokal Jakarta. */
export async function upsertSnapshot(userId: string, db: Db = getPool()) {
  const state = await loadUserState(db, userId)
  if (!state.onboarded) return null
  const metrics = computeMetrics(state)
  const result = computeScore(state, metrics)
  const bottleneckId = detectBottlenecks(metrics)[0]?.id ?? null
  const { rows } = await db.query(
    `INSERT INTO score_snapshots (user_id, snap_date, score, breakdown, bottleneck_id, income, expense, cashflow, net_worth, emergency_months, basis, basis_months)
     VALUES ($1, (now() AT TIME ZONE 'Asia/Jakarta')::date, $2, $3::jsonb, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (user_id, snap_date) DO UPDATE SET score = EXCLUDED.score, breakdown = EXCLUDED.breakdown,
       bottleneck_id = EXCLUDED.bottleneck_id, income = EXCLUDED.income, expense = EXCLUDED.expense,
       cashflow = EXCLUDED.cashflow, net_worth = EXCLUDED.net_worth, emergency_months = EXCLUDED.emergency_months,
       basis = EXCLUDED.basis, basis_months = EXCLUDED.basis_months
     RETURNING id, to_char(snap_date, 'YYYY-MM-DD') snap_date, score, bottleneck_id, income, expense, cashflow, net_worth, emergency_months, basis, basis_months, breakdown, recorded_at`,
    [userId, result.total, JSON.stringify(toBreakdownJson(result)), bottleneckId, Math.round(metrics.income), Math.round(metrics.expense), Math.round(metrics.cashflow), Math.round(metrics.netWorth), metrics.emergencyMonths, metrics.basisLevel, metrics.basisMonths]
  )
  return rows[0]
}
