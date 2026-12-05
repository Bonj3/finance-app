import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { currentHypotheses } from '../../src/ai'
import { computeMetrics, detectBottlenecks, generateWeek, reassess } from '../../src/engine'
import { loadUserState, mapMissionRow } from './state'

const UuidParamSchema = z.string().uuid('ID misi harus berformat UUID.')

const PatchMissionSchema = z
  .object({
    done: z.boolean().optional(),
    result: z.enum(['support', 'against', 'unclear']).nullable().optional(),
  })
  .refine((v) => v.done !== undefined || v.result !== undefined, {
    message: 'Minimal done atau result harus diisi.',
  })

export const missionsRouter = Router()

missionsRouter.use(requireAuth)

missionsRouter.post('/week/generate', async (req, res) => {
  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)

    if (state.week) {
      await client.query('COMMIT')
      res.status(200).json({ week: state.week, created: false })
      return
    }

    if (!state.onboarded || state.profile.plan !== 'plus') {
      await client.query('ROLLBACK')
      res.status(400).json({ error: 'not_eligible' })
      return
    }

    const m = computeMetrics(state)
    const { hyps } = currentHypotheses(state, m, detectBottlenecks(m)[0])
    if (!hyps.length) {
      await client.query('ROLLBACK')
      res.status(400).json({ error: 'no_diagnosis' })
      return
    }

    const week = generateWeek(state, hyps, m)
    if (week.missions.length > 0) {
      const values: unknown[] = []
      const placeholders = week.missions.map((item, i) => {
        const base = i * 8
        values.push(item.id, userId, week.start, item.hypId, item.kind, item.title, item.detail, item.done)
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, true)`
      })
      await client.query(
        `INSERT INTO missions (id, user_id, week_start, hyp_id, kind, title, detail, done, is_current)
         VALUES ${placeholders.join(', ')}`,
        values
      )
    }

    await client.query('COMMIT')
    res.status(201).json({ week, created: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/week/generate', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

missionsRouter.post('/week/reassess', async (req, res) => {
  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)
    if (!state.week) {
      await client.query('ROLLBACK')
      res.status(400).json({ error: 'no_active_week' })
      return
    }

    const next = reassess(state)
    await client.query('UPDATE profiles SET evidence = $1::jsonb, updated_at = now() WHERE user_id = $2', [
      JSON.stringify(next.evidence),
      userId,
    ])
    await client.query('UPDATE missions SET is_current = false, updated_at = now() WHERE user_id = $1 AND is_current = true', [
      userId,
    ])

    await client.query('COMMIT')
    res.status(200).json({ evidence: next.evidence, history: next.history, week: null })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/week/reassess', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
})

missionsRouter.patch('/missions/:id', async (req, res) => {
  const idParsed = UuidParamSchema.safeParse(req.params.id)
  if (!idParsed.success) {
    res.status(400).json({ error: 'bad_request', message: idParsed.error.issues[0]?.message })
    return
  }

  const bodyParsed = PatchMissionSchema.safeParse(req.body)
  if (!bodyParsed.success) {
    res.status(400).json({ error: 'bad_request', message: bodyParsed.error.issues[0]?.message })
    return
  }

  const userId = req.userId!
  const pool = getPool()

  try {
    const existingRes = await pool.query(
      `SELECT id, to_char(week_start, 'YYYY-MM-DD') AS week_start, hyp_id, kind, title, detail, done, result, is_current, completed_at
       FROM missions
       WHERE id = $1 AND user_id = $2`,
      [idParsed.data, userId]
    )
    const cur = existingRes.rows[0]
    if (!cur) {
      res.status(404).json({ error: 'not_found' })
      return
    }

    const nextDone = bodyParsed.data.done ?? cur.done
    let nextResult = bodyParsed.data.result !== undefined ? bodyParsed.data.result : cur.result
    if (!nextDone || cur.kind !== 'experiment') {
      nextResult = null
    }
    const nextCompletedAt = nextDone ? cur.completed_at ?? new Date() : null

    const { rows } = await pool.query(
      `UPDATE missions
       SET done = $1, result = $2, completed_at = $3, updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING id, to_char(week_start, 'YYYY-MM-DD') AS week_start, hyp_id, kind, title, detail, done, result, is_current`,
      [nextDone, nextResult, nextCompletedAt, idParsed.data, userId]
    )

    res.status(200).json({ mission: mapMissionRow(rows[0]) })
  } catch (err) {
    console.error('[ascent] PATCH /api/missions/:id', err)
    res.status(500).json({ error: 'internal' })
  }
})
