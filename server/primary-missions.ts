import type { Pool, PoolClient } from 'pg'
import { computeMetrics, detectBottlenecks, type BottleneckId } from '../src/engine'
import { createMainMission, metricValue, progressToward, nextMissionStatus, type MissionMetric, type MissionTrack } from '../src/mission'
import type { State } from '../src/lib'
import { planLimits } from '../src/plans'

export class TrackLimitError extends Error {
  constructor() {
    super('track_limit')
    this.name = 'TrackLimitError'
  }
}

export async function countActiveTracks(db: Db, userId: string) {
  const { rows } = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM primary_missions WHERE user_id=$1 AND status='active'`, [userId])
  return rows[0]?.count ?? 0
}

type Db = Pick<Pool | PoolClient, 'query'>
type PrimaryRow = { id: string; bottleneck_id: BottleneckId; track: MissionTrack; objective: string; metric_key: MissionMetric; start_value: number; target_value: number; deadline: string; current_value: number; manual_value: number | null; progress: number; status: 'active' | 'done' | 'replaced' }

const metricFor = (key: MissionMetric, state: State, experimentsDone: number) => metricValue(key, computeMetrics(state), experimentsDone)
const countExperiments = (state: State) => [ ...state.history, ...(state.week ? [state.week] : []) ].flatMap((w) => w.missions).filter((x) => x.kind === 'experiment' && x.done).length

export async function getPrimaryMission(db: Db, userId: string, state: State) {
  const { rows } = await db.query<PrimaryRow>(`SELECT id,bottleneck_id,track,objective,metric_key,start_value,target_value,to_char(deadline,'YYYY-MM-DD') deadline,current_value,manual_value,progress,status FROM primary_missions WHERE user_id=$1 AND status='active' ORDER BY updated_at DESC, created_at DESC LIMIT 1`, [userId])
  const row = rows[0]
  if (!row) return null
  const experimentsDone = countExperiments(state)
  const currentValue = metricFor(row.metric_key, state, experimentsDone)
  return { id: row.id, bottleneckId: row.bottleneck_id, track: row.track, objective: row.objective, metricKey: row.metric_key, startValue: Number(row.start_value), currentValue, targetValue: Number(row.target_value), deadline: row.deadline, progress: progressToward(Number(row.start_value), currentValue, Number(row.target_value)), status: row.status }
}

export async function ensurePrimaryMission(db: Db, userId: string, state: State) {
  const active = await getPrimaryMission(db, userId, state)
  if (active) return active
  const metrics = computeMetrics(state)
  const bottleneck = detectBottlenecks(metrics)[0]
  if (!bottleneck) return null
  const doneExperiments = countExperiments(state)
  const mission = createMainMission(bottleneck, metrics, new Date(), doneExperiments)
  const { rows } = await db.query<PrimaryRow>(`INSERT INTO primary_missions (user_id,bottleneck_id,track,objective,metric_key,start_value,target_value,deadline,current_value,progress) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$6,$9) RETURNING id,bottleneck_id,track,objective,metric_key,start_value,target_value,to_char(deadline,'YYYY-MM-DD') deadline,current_value,progress,status`, [userId,mission.bottleneckId,mission.track,mission.objective,mission.metricKey,mission.startValue,mission.targetValue,mission.deadlineDate,mission.progress])
  await db.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'primary_mission_created',$2::jsonb)`, [userId, JSON.stringify({ bottleneckId: mission.bottleneckId, metricKey: mission.metricKey })])
  const r = rows[0]
  return { id: r.id, bottleneckId: r.bottleneck_id, track: r.track, objective: r.objective, metricKey: r.metric_key, startValue: Number(r.start_value), currentValue: Number(r.current_value), targetValue: Number(r.target_value), deadline: r.deadline, progress: Number(r.progress), status: r.status }
}

/** Mengaktifkan lintasan: memakai yang sudah aktif, atau menambah baru sampai batas paket. */
export async function selectPrimaryMissionTrack(db: Db, userId: string, state: State, track: MissionTrack) {
  const { rows: existing } = await db.query<PrimaryRow>(
    `SELECT id,bottleneck_id,track,objective,metric_key,start_value,target_value,to_char(deadline,'YYYY-MM-DD') deadline,current_value,manual_value,progress,status
     FROM primary_missions WHERE user_id=$1 AND status='active' AND track=$2 LIMIT 1`,
    [userId, track]
  )
  if (existing[0]) {
    const row = existing[0]
    await db.query(`UPDATE primary_missions SET updated_at=now() WHERE id=$1 AND user_id=$2`, [row.id, userId])
    const experimentsDone = countExperiments(state)
    const currentValue = metricFor(row.metric_key, state, experimentsDone)
    return { id: row.id, bottleneckId: row.bottleneck_id, track: row.track, objective: row.objective, metricKey: row.metric_key, startValue: Number(row.start_value), currentValue, targetValue: Number(row.target_value), deadline: row.deadline, progress: progressToward(Number(row.start_value), currentValue, Number(row.target_value)), status: row.status }
  }

  const limit = planLimits(state.profile.plan).tracks
  const activeCount = await countActiveTracks(db, userId)
  if (activeCount >= limit) throw new TrackLimitError()

  const metrics = computeMetrics(state)
  const bottleneck = detectBottlenecks(metrics)[0] ?? { id: 'healthy' as BottleneckId }
  const experimentsDone = countExperiments(state)
  const mission = createMainMission(bottleneck as Parameters<typeof createMainMission>[0], metrics, new Date(), experimentsDone, track)
  const { rows } = await db.query<PrimaryRow>(
    `INSERT INTO primary_missions (user_id,bottleneck_id,track,objective,metric_key,start_value,target_value,deadline,current_value,progress)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$6,$9)
     RETURNING id,bottleneck_id,track,objective,metric_key,start_value,target_value,to_char(deadline,'YYYY-MM-DD') deadline,current_value,progress,status`,
    [userId, mission.bottleneckId, mission.track, mission.objective, mission.metricKey, mission.startValue, mission.targetValue, mission.deadlineDate, mission.progress]
  )
  const row = rows[0]
  if (!row) return null
  return { id: row.id, bottleneckId: row.bottleneck_id, track: row.track, objective: row.objective, metricKey: row.metric_key, startValue: Number(row.start_value), currentValue: Number(row.current_value), targetValue: Number(row.target_value), deadline: row.deadline, progress: Number(row.progress), status: row.status }
}

/** Evaluasi status, log perpindahan, dan aktifkan misi sesuai bottleneck terkini. Panggil di transaksi caller. */
export async function evaluatePrimaryMission(db: Db, userId: string, state: State) {
  const active = await getPrimaryMission(db, userId, state)
  const metrics = computeMetrics(state)
  const top = detectBottlenecks(metrics)[0]
  if (active) {
    const experimentsDone = countExperiments(state)
    const rawMetric = metricFor(active.metricKey as MissionMetric, state, experimentsDone)
    const metricCurrent = rawMetric
    const metricProgress = progressToward(active.startValue, metricCurrent, active.targetValue)
    const changed = !!top && top.id !== active.bottleneckId
    const status = nextMissionStatus(active, metricCurrent, changed ? top?.id : undefined)
    await db.query(`UPDATE primary_missions SET current_value=$1,manual_value=NULL,progress=$2,status=$3,completed_at=CASE WHEN $3='done' THEN now() ELSE completed_at END,updated_at=now() WHERE id=$4 AND user_id=$5`, [metricCurrent, metricProgress, status, active.id, userId])
    if (status !== 'active') {
      await db.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'primary_mission_status_changed',$2::jsonb)`, [userId, JSON.stringify({ id: active.id, from: 'active', to: status })])
      if (status === 'done') await db.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'primary_mission_done',$2::jsonb)`, [userId, JSON.stringify({ id: active.id, bottleneckId: active.bottleneckId })])
    }
    if (status === 'active') return { ...active, currentValue: metricCurrent, progress: metricProgress, status }
  }
  if (!top) return null
  return ensurePrimaryMission(db, userId, state)
}

