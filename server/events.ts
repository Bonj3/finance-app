import type { Pool, PoolClient } from 'pg'

type Db = Pick<Pool | PoolClient, 'query'>

export async function insertEvent(db: Db, userId: string, eventName: string, payload: Record<string, unknown> = {}, at?: Date) {
  if (at) {
    await db.query(`INSERT INTO events (user_id,event_name,payload,created_at) VALUES ($1,$2,$3::jsonb,$4)`, [
      userId,
      eventName,
      JSON.stringify(payload),
      at.toISOString(),
    ])
    return
  }
  await db.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,$2,$3::jsonb)`, [userId, eventName, JSON.stringify(payload)])
}

export async function hitPaywall(db: Db, userId: string, feature: string) {
  await insertEvent(db, userId, 'paywall_hit', { feature })
}

export async function countDiagnosisRuns(db: Db, userId: string, now = new Date()) {
  const { rows } = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count
     FROM events
     WHERE user_id = $1
       AND event_name = 'diagnosis_run'
       AND (created_at AT TIME ZONE 'Asia/Jakarta') >= date_trunc('month', ($2::timestamptz AT TIME ZONE 'Asia/Jakarta'))
       AND (created_at AT TIME ZONE 'Asia/Jakarta') < date_trunc('month', ($2::timestamptz AT TIME ZONE 'Asia/Jakarta')) + interval '1 month'`,
    [userId, now.toISOString()]
  )
  return rows[0]?.count ?? 0
}
