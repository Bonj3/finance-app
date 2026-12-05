import pg, { type Pool, type PoolConfig } from 'pg'
import { loadServerEnv } from './env'

// Parse bigint (OID 20) dan numeric (OID 1700) menjadi number agar selaras dengan angka TS.
pg.types.setTypeParser(20, (val: string) => Number(val))
pg.types.setTypeParser(1700, (val: string) => Number(val))
// Pertahankan kolom date (OID 1082) sebagai string YYYY-MM-DD tanpa konversi timezone.
pg.types.setTypeParser(1082, (val: string) => val)

let pool: Pool | null = null

function normalizeConnectionString(raw: string): string {
  try {
    new URL(raw)
    return raw
  } catch {
    const match = raw.match(/^(postgres(?:ql)?:\/\/)(.+)$/i)
    if (!match) return raw
    const [, scheme, rest] = match
    const atIdx = rest.lastIndexOf('@')
    if (atIdx === -1) return raw
    const userInfo = rest.slice(0, atIdx)
    const hostPart = rest.slice(atIdx + 1)
    const colonIdx = userInfo.indexOf(':')
    if (colonIdx === -1) return raw
    const user = userInfo.slice(0, colonIdx)
    const pass = userInfo.slice(colonIdx + 1)
    return `${scheme}${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${hostPart}`
  }
}

function sslConfig(connectionString: string): PoolConfig['ssl'] {
  if (/sslmode=disable/i.test(connectionString)) return false
  if (/^postgres(ql)?:\/\/[^/]*@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(connectionString)) return undefined
  return { rejectUnauthorized: false }
}

/** Mengembalikan pool koneksi Postgres tunggal dari DATABASE_URL. */
export function getPool(): Pool {
  if (pool) return pool
  loadServerEnv()
  const raw = process.env.DATABASE_URL?.trim()
  if (!raw) {
    throw new Error('DATABASE_URL belum diatur di .env.local')
  }
  const schema = process.env.DB_SCHEMA?.trim()
  if (schema && !/^[a-z_][a-z0-9_]*$/i.test(schema)) {
    throw new Error('DB_SCHEMA tidak valid')
  }
  const connectionString = normalizeConnectionString(raw)
  pool = new pg.Pool({
    connectionString,
    ssl: sslConfig(connectionString),
    ...(schema && schema !== 'public' ? { options: `-c search_path=${schema},public` } : {}),
    max: 4,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 25_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  })
  pool.on('error', (err) => {
    console.error('[ascent] pg pool idle error:', err.message)
  })
  return pool
}

/** Menutup pool koneksi Postgres aktif dan mereset singleton-nya. */
export async function closePool(): Promise<void> {
  if (!pool) return
  const current = pool
  pool = null
  await current.end()
}

/** Mengecek apakah database bisa dihubungi dengan query ringan. */
export async function checkDbHealth(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await getPool().query('SELECT 1')
    return { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Koneksi database gagal'
    return { ok: false, error: message }
  }
}
