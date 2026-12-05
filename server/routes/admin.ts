import { Router } from 'express'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'

export const adminRouter = Router()
adminRouter.use(requireAuth)

adminRouter.get('/metrics', async (req, res) => {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail || req.user?.email.toLowerCase() !== adminEmail) {
    res.status(403).json({ error: 'forbidden' })
    return
  }
  try {
    const pool = getPool()
    const [users, primary, actions, scoreChange] = await Promise.all([
      pool.query<{ count: number }>('SELECT count(*)::int count FROM users'),
      pool.query<{ total: number; completed: number }>("SELECT count(*)::int total, count(*) FILTER (WHERE status='done')::int completed FROM primary_missions"),
      pool.query<{ total: number; completed: number }>('SELECT count(*)::int total, count(*) FILTER (WHERE done)::int completed FROM missions'),
      pool.query<{ average: number }>(`WITH changes AS (SELECT score - lag(score) OVER (PARTITION BY user_id ORDER BY snap_date) AS delta FROM score_snapshots) SELECT COALESCE(avg(delta),0)::float8 average FROM changes WHERE delta IS NOT NULL`),
    ])
    const ratio = (completed: number, total: number) => total ? completed / total : null
    res.status(200).json({
      users: users.rows[0].count,
      primaryMissionCompletion: { total: primary.rows[0].total, completed: primary.rows[0].completed, rate: ratio(primary.rows[0].completed, primary.rows[0].total) },
      actionCompletion: { total: actions.rows[0].total, completed: actions.rows[0].completed, rate: ratio(actions.rows[0].completed, actions.rows[0].total) },
      averageScoreChange: scoreChange.rows[0].average,
    })
  } catch (err) {
    console.error('[ascent] GET /api/admin/metrics', err)
    res.status(500).json({ error: 'internal' })
  }
})
