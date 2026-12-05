import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Pastikan semua tes berjalan di schema Postgres `test`, terpisah dari `public` dan data demo.
process.env.DB_SCHEMA = 'test'

import { getPool } from './db/pool'

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'db', 'migrations')

let initialized = false

export async function setupTestSchema() {
  const pool = getPool()
  if (initialized) return pool

  let client
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      client = await pool.connect()
      break
    } catch (err) {
      if (attempt === 3) throw err
      await new Promise((r) => setTimeout(r, 1000 * attempt))
    }
  }
  if (!client) throw new Error('Gagal menghubungkan pool test')

  try {
    await client.query('CREATE SCHEMA IF NOT EXISTS test')
    await client.query('SET search_path TO test, public')
    await client.query(`
      CREATE TABLE IF NOT EXISTS test.schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE test.schema_migrations ENABLE ROW LEVEL SECURITY;
    `)

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((name) => name.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b))

    const { rows } = await client.query<{ version: string }>('SELECT version FROM test.schema_migrations')
    const applied = new Set(rows.map((r) => r.version))

    for (const file of files) {
      if (applied.has(file)) continue
      const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8')
      await client.query('BEGIN')
      try {
        await client.query('SET LOCAL search_path TO test, public')
        await client.query(sql)
        await client.query('INSERT INTO test.schema_migrations (version) VALUES ($1)', [file])
        await client.query('COMMIT')
      } catch (err) {
        await client.query('ROLLBACK')
        throw err
      }
    }

    initialized = true
    return pool
  } finally {
    client.release()
  }
}
