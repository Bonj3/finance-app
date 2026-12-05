import { Router } from 'express'
import { SESSION_COOKIE, clearCookieOptions, requireAuth } from '../auth'
import { getPool } from '../db/pool'

export const accountRouter = Router()

accountRouter.use(requireAuth)

accountRouter.post('/delete', async (req, res) => {
  const userId = req.userId!
  try {
    const result = await getPool().query('DELETE FROM users WHERE id = $1', [userId])
    res.clearCookie(SESSION_COOKIE, clearCookieOptions())
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'not_found' })
      return
    }
    res.status(200).json({ ok: true })
  } catch (err) {
    console.error('[ascent] /api/account/delete', err)
    res.status(500).json({ error: 'internal' })
  }
})

accountRouter.get('/export', async (req, res) => {
  const userId = req.userId!
  const pool = getPool()

  try {
    const [userRes, profileRes, subRes, txRes, scoreRes, primaryRes, missionRes, aiRes, eventRes] = await Promise.all([
      pool.query('SELECT id, email, name, created_at, updated_at FROM users WHERE id = $1', [userId]),
      pool.query('SELECT * FROM profiles WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY started_at DESC', [userId]),
      pool.query('SELECT * FROM transactions WHERE user_id = $1 ORDER BY tx_date DESC, created_at DESC', [userId]),
      pool.query('SELECT * FROM score_snapshots WHERE user_id = $1 ORDER BY snap_date DESC', [userId]),
      pool.query('SELECT * FROM primary_missions WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      pool.query('SELECT * FROM missions WHERE user_id = $1 ORDER BY week_start DESC, created_at ASC', [userId]),
      pool.query('SELECT * FROM ai_outputs WHERE user_id = $1 ORDER BY generated_at DESC', [userId]),
      pool.query('SELECT * FROM events WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
    ])

    res.status(200).json({
      exportedAt: new Date().toISOString(),
      user: userRes.rows[0] ?? null,
      profile: profileRes.rows[0] ?? null,
      subscriptions: subRes.rows,
      transactions: txRes.rows,
      scoreSnapshots: scoreRes.rows,
      primaryMissions: primaryRes.rows,
      missions: missionRes.rows,
      aiOutputs: aiRes.rows,
      events: eventRes.rows,
    })
  } catch (err) {
    console.error('[ascent] /api/account/export', err)
    res.status(500).json({ error: 'internal' })
  }
})
