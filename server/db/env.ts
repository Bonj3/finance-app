import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import dotenv from 'dotenv'

let loaded = false

/** Memuat variabel lingkungan dari .env.local (prioritas utama) lalu .env sebagai cadangan. */
export function loadServerEnv() {
  if (loaded) return
  loaded = true
  const cwd = process.cwd()
  for (const name of ['.env.local', '.env']) {
    const file = resolve(cwd, name)
    if (existsSync(file)) dotenv.config({ path: file, quiet: true })
  }
}
