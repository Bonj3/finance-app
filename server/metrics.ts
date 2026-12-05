import { getPool } from './db/pool'
import { loadServerEnv } from './db/env'

loadServerEnv()

async function printMetrics() {
  const pool = getPool()
  try {
    const names = [
      'plan_viewed',
      'checkout_started',
      'plan_activated',
      'plan_cancelled',
      'paywall_hit',
      'diagnosis_run',
    ]
    const counts = await pool.query<{ event_name: string; count: number }>(
      `SELECT event_name, count(*)::int AS count
       FROM events
       WHERE event_name = ANY($1)
       GROUP BY event_name
       ORDER BY event_name`,
      [names]
    )
    const byName = Object.fromEntries(names.map((name) => [name, 0])) as Record<string, number>
    for (const row of counts.rows) byName[row.event_name] = row.count

    const conversion = await pool.query<{ started: number; activated: number }>(
      `SELECT
         count(*) FILTER (WHERE event_name = 'checkout_started')::int AS started,
         count(*) FILTER (WHERE event_name = 'plan_activated')::int AS activated
       FROM events`
    )
    const started = conversion.rows[0]?.started ?? 0
    const activated = conversion.rows[0]?.activated ?? 0
    const rate = started ? activated / started : 0

    const paywalls = await pool.query<{ feature: string | null; count: number }>(
      `SELECT payload->>'feature' AS feature, count(*)::int AS count
       FROM events
       WHERE event_name = 'paywall_hit'
       GROUP BY payload->>'feature'
       ORDER BY count DESC`
    )

    console.log('Event\tJumlah')
    for (const name of names) console.log(`${name}\t${byName[name]}`)
    if (paywalls.rows.length > 0) {
      console.log('')
      console.log('Rincian paywall_hit')
      for (const row of paywalls.rows) console.log(`${row.feature ?? 'unknown'}\t${row.count}`)
    }
    console.log('')
    console.log('Konversi checkout_started → plan_activated')
    console.log(`checkout_started\t${started}`)
    console.log(`plan_activated\t${activated}`)
    console.log(`rasio\t${started ? `${(rate * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : '—'}`)
  } finally {
    await pool.end()
  }
}

printMetrics().catch((err) => {
  console.error('[metrics] Gagal:', err)
  process.exit(1)
})
