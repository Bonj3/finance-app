import { Router } from 'express'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { currentHypotheses } from '../../src/ai'
import { computeMetrics, detectBottlenecks, generateWeek, reassess } from '../../src/engine'
import { loadUserState, mapMissionRow } from './state'
import { upsertSnapshot } from '../score-snapshots'
import {
  TargetCapError,
  TrackLimitError,
  ensurePrimaryMission,
  evaluatePrimaryMission,
  raisePrimaryMissionTarget,
  selectPrimaryMissionTrack,
} from '../primary-missions'
import { z } from 'zod'
import { createWeeklyMissionAction } from '../../src/mission-actions'
import { metricAfterMissionAction } from '../../src/mission-actions'
import type { MissionTrack } from '../../src/mission'
import { planLimits } from '../../src/plans'
import { hitPaywall } from '../events'

const UuidParamSchema = z.string().uuid('ID misi harus berformat UUID.')

const PatchMissionSchema = z
  .object({
    done: z.boolean().optional(),
    result: z.enum(['support', 'against', 'unclear']).nullable().optional(),
    actualAmount: z.number().finite().int().nonnegative().max(1_000_000_000_000).optional(),
  })
  .refine((v) => v.done !== undefined || v.result !== undefined, {
    message: 'Minimal done atau result harus diisi.',
  })

function supportPrimaryMission(week: ReturnType<typeof generateWeek>, mission: Awaited<ReturnType<typeof ensurePrimaryMission>>, metrics: ReturnType<typeof computeMetrics>, profile?: import('../../src/lib').Profile) {
  if (!mission || !week.missions.length) return new Map<string, { actionMetric: string; plannedAmount: number | null }>()
  const first = week.missions.find((item) => !item.done)
  if (!first) return new Map<string, { actionMetric: string; plannedAmount: number | null }>()
  const action = createWeeklyMissionAction(mission, metrics, new Date(), profile)
  first.title = action.title
  first.detail = action.detail
  first.kind = action.kind
  first.actionMetric = action.actionMetric
  first.plannedAmount = action.plannedAmount
  return new Map([[first.id, { actionMetric: action.actionMetric, plannedAmount: action.plannedAmount }]])
}

export const missionsRouter = Router()

missionsRouter.use(requireAuth)

missionsRouter.post('/week/generate', async (req, res) => {
  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)
    const primaryMission = await ensurePrimaryMission(client, userId, state)

    if (state.week) {
      const metrics = computeMetrics(state)
      const actionMetadata = supportPrimaryMission(state.week, primaryMission, metrics, state.profile)
      const supported = state.week.missions.find((item) => actionMetadata.has(item.id))
      if (supported && primaryMission) {
        const metadata = actionMetadata.get(supported.id)!
        await client.query(
          `UPDATE missions SET title=$1,detail=$2,kind=$3,action_metric=$4,planned_amount=$5,primary_mission_id=$6,updated_at=now() WHERE id=$7 AND user_id=$8 AND is_current=true AND done=false`,
          [supported.title,supported.detail,supported.kind,metadata.actionMetric,metadata.plannedAmount,primaryMission.id,supported.id,userId]
        )
      }
      await client.query('COMMIT')
      res.status(200).json({ week: state.week, created: false })
      return
    }

    if (!planLimits(state.profile.plan).weeklyMissions) {
      await client.query('ROLLBACK')
      await hitPaywall(pool, userId, 'weekly_missions')
      res.status(403).json({ error: 'plan_required' })
      return
    }
    if (!state.onboarded) {
      await client.query('ROLLBACK')
      res.status(400).json({ error: 'not_onboarded' })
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
      const actionMetadata = supportPrimaryMission(week, primaryMission, m, state.profile)
      const values: unknown[] = []
      const placeholders = week.missions.map((item, i) => {
        const base = i * 11
        const metadata = actionMetadata.get(item.id)
        values.push(item.id, userId, week.start, item.hypId, item.kind, item.title, item.detail, item.done, primaryMission?.id ?? null, metadata?.actionMetric ?? null, metadata?.plannedAmount ?? null)
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, true, $${base + 9}, $${base + 10}, $${base + 11})`
      })
      await client.query(
        `INSERT INTO missions (id, user_id, week_start, hyp_id, kind, title, detail, done, is_current, primary_mission_id, action_metric, planned_amount)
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

const reassessHandler = async (req: import('express').Request, res: import('express').Response) => {
  const userId = req.userId!
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)
    if (!planLimits(state.profile.plan).weeklyReassess) {
      await client.query('ROLLBACK')
      await hitPaywall(pool, userId, 'weekly_reassess')
      res.status(403).json({ error: 'plan_required' })
      return
    }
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

    await upsertSnapshot(userId, client)
    const updatedState = { ...state, evidence: next.evidence, history: next.history, week: null }
    const primaryMission = await evaluatePrimaryMission(client, userId, updatedState)
    const metrics = computeMetrics(updatedState)
    const { hyps } = currentHypotheses(updatedState, metrics, detectBottlenecks(metrics)[0])
    const week = hyps.length ? generateWeek(updatedState, hyps, metrics) : null
    if (week?.missions.length) {
      const actionMetadata = supportPrimaryMission(week, primaryMission, metrics, updatedState.profile)
      const values: unknown[] = []
      const tuples = week.missions.map((item, i) => {
        const n = i * 11
        const metadata = actionMetadata.get(item.id)
        values.push(item.id, userId, week.start, item.hypId, item.kind, item.title, item.detail, item.done, primaryMission?.id ?? null, metadata?.actionMetric ?? null, metadata?.plannedAmount ?? null)
        return `($${n + 1},$${n + 2},$${n + 3},$${n + 4},$${n + 5},$${n + 6},$${n + 7},$${n + 8},true,$${n + 9},$${n + 10},$${n + 11})`
      })
      await client.query(`INSERT INTO missions (id,user_id,week_start,hyp_id,kind,title,detail,done,is_current,primary_mission_id,action_metric,planned_amount) VALUES ${tuples.join(',')}`, values)
    }
    await client.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'reassess',$2::jsonb)`, [userId, JSON.stringify({ primaryMissionId: primaryMission?.id ?? null, newWeek: !!week })])
    await client.query('COMMIT')
    res.status(200).json({ evidence: next.evidence, history: next.history, week, primaryMission })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/week/reassess', err)
    res.status(500).json({ error: 'internal' })
  } finally {
    client.release()
  }
}

missionsRouter.post('/week/reassess', reassessHandler)
missionsRouter.post('/reassess', reassessHandler)

missionsRouter.patch('/primary-mission/track', async (req, res) => {
  const parsed = z.object({ track: z.enum(['dana_darurat', 'naikkan_penghasilan', 'rem_pengeluaran']) }).safeParse(req.body)
  if (!parsed.success) { res.status(400).json({ error: 'bad_request' }); return }
  const userId = req.userId!
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)
    let primaryMission
    try {
      primaryMission = await selectPrimaryMissionTrack(client, userId, state, parsed.data.track as MissionTrack)
    } catch (err) {
      if (err instanceof TrackLimitError) {
        await client.query('ROLLBACK')
        await hitPaywall(getPool(), userId, 'tracks')
        res.status(409).json({ error: 'track_limit', message: 'Batas lintasan aktif untuk paketmu sudah tercapai.' })
        return
      }
      throw err
    }
    if (!primaryMission) { await client.query('ROLLBACK'); res.status(404).json({ error: 'not_found' }); return }

    const action = createWeeklyMissionAction(primaryMission, computeMetrics(state), new Date(), state.profile)
    const pending = await client.query<{ id: string }>(
      `SELECT id FROM missions WHERE user_id=$1 AND is_current=true AND done=false ORDER BY created_at ASC LIMIT 1 FOR UPDATE`,
      [userId]
    )
    if (pending.rows[0]) {
      await client.query(
        `UPDATE missions SET title=$1,detail=$2,kind=$3,action_metric=$4,planned_amount=$5,actual_amount=NULL,primary_mission_id=$6,updated_at=now()
         WHERE id=$7 AND user_id=$8 AND is_current=true`,
        [action.title,action.detail,action.kind,action.actionMetric,action.plannedAmount,primaryMission.id,pending.rows[0].id,userId]
      )
    }
    await client.query('COMMIT')
    res.status(200).json({ primaryMission })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] PATCH /api/primary-mission/track', err)
    res.status(500).json({ error: 'internal' })
  } finally { client.release() }
})

missionsRouter.post('/primary-mission/raise-target', async (req, res) => {
  const userId = req.userId!
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const state = await loadUserState(client, userId)
    let primaryMission
    try {
      primaryMission = await raisePrimaryMissionTarget(client, userId, state)
    } catch (err) {
      if (err instanceof TargetCapError) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'target_max', message: 'Target aman maksimal sudah tercapai. Pilih lintasan lain.' })
        return
      }
      throw err
    }
    if (!primaryMission) {
      await client.query('ROLLBACK')
      res.status(404).json({ error: 'not_found' })
      return
    }
    const action = createWeeklyMissionAction(primaryMission, computeMetrics(state), new Date(), state.profile)
    const pending = await client.query<{ id: string }>(
      `SELECT id FROM missions WHERE user_id=$1 AND is_current=true AND done=false ORDER BY created_at ASC LIMIT 1 FOR UPDATE`,
      [userId]
    )
    if (pending.rows[0]) {
      await client.query(
        `UPDATE missions SET title=$1,detail=$2,kind=$3,action_metric=$4,planned_amount=$5,actual_amount=NULL,primary_mission_id=$6,updated_at=now()
         WHERE id=$7 AND user_id=$8 AND is_current=true`,
        [action.title, action.detail, action.kind, action.actionMetric, action.plannedAmount, primaryMission.id, pending.rows[0].id, userId]
      )
    }
    await client.query('COMMIT')
    res.status(200).json({ primaryMission })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] POST /api/primary-mission/raise-target', err)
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
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const existingRes = await client.query(
      `SELECT id, to_char(week_start, 'YYYY-MM-DD') AS week_start, hyp_id, kind, title, detail, done, result, is_current, completed_at, action_metric, planned_amount, primary_mission_id
       FROM missions WHERE id = $1 AND user_id = $2 FOR UPDATE`, [idParsed.data, userId])
    const cur = existingRes.rows[0]
    if (!cur) { await client.query('ROLLBACK'); res.status(404).json({ error: 'not_found' }); return }
    const nextDone = bodyParsed.data.done ?? cur.done
    const transitionedDone = !cur.done && nextDone
    if (transitionedDone && cur.action_metric && cur.action_metric !== 'experiments_done' && bodyParsed.data.actualAmount === undefined) {
      await client.query('ROLLBACK'); res.status(400).json({ error: 'actual_amount_required' }); return
    }
    let nextResult = bodyParsed.data.result !== undefined ? bodyParsed.data.result : cur.result
    if (!nextDone || cur.kind !== 'experiment') nextResult = null
    const nextCompletedAt = nextDone ? cur.completed_at ?? new Date() : null
    const actualAmount = transitionedDone ? bodyParsed.data.actualAmount ?? null : cur.actual_amount
    const { rows } = await client.query(
      `UPDATE missions SET done=$1,result=$2,completed_at=$3,actual_amount=$4,updated_at=now()
       WHERE id=$5 AND user_id=$6
       RETURNING id,to_char(week_start,'YYYY-MM-DD') AS week_start,hyp_id,kind,title,detail,done,result,is_current,action_metric,planned_amount,actual_amount,primary_mission_id`,
      [nextDone,nextResult,nextCompletedAt,actualAmount,idParsed.data,userId])

    if (transitionedDone) {
      if (cur.action_metric && actualAmount !== null && cur.action_metric !== 'experiments_done') {
        const state = await loadUserState(client, userId)
        const current = await ensurePrimaryMission(client, userId, state)
        if (current && current.id === cur.primary_mission_id) {
          if (cur.action_metric === 'emergency_months') {
            await client.query('UPDATE profiles SET assets=assets+$1,updated_at=now() WHERE user_id=$2', [actualAmount, userId])
            await upsertSnapshot(userId, client)
          } else {
            const metric = metricAfterMissionAction(cur.action_metric, current.currentValue, actualAmount, computeMetrics(state))
            const progress = Math.max(0, Math.min(100, Math.round(((metric - current.startValue) / (current.targetValue - current.startValue || 1)) * 100)))
            await client.query(`UPDATE primary_missions SET current_value=$1,manual_value=$1,progress=$2,updated_at=now() WHERE id=$3 AND user_id=$4 AND status='active'`, [metric, progress, current.id, userId])
          }
        }
      }
      await client.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'action_done',$2::jsonb)`, [userId, JSON.stringify({ missionId: idParsed.data, kind: cur.kind, actionMetric: cur.action_metric, actualAmount })])
    }
    await client.query('COMMIT')
    res.status(200).json({ mission: mapMissionRow(rows[0]) })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[ascent] PATCH /api/missions/:id', err)
    res.status(500).json({ error: 'internal' })
  } finally { client.release() }
})
