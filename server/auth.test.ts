import crypto from 'node:crypto'
import { OAuth2Client } from 'google-auth-library'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupTestSchema } from './test-db'
import { createApp } from './app'
import { SESSION_COOKIE, hashToken, resetAuthRateLimit } from './auth'
import { closePool, getPool } from './db/pool'
import { loadServerEnv } from './db/env'

loadServerEnv()
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL)

const app = createApp()
const createdEmails: string[] = []
const googleEnvNames = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'APP_URL'] as const
const originalGoogleEnv = Object.fromEntries(googleEnvNames.map((name) => [name, process.env[name]])) as Record<(typeof googleEnvNames)[number], string | undefined>

function uniqueEmail(prefix: string) {
  const email = `${prefix}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}@ascent.test`.toLowerCase()
  createdEmails.push(email)
  return email
}

function extractCookieValue(setCookie: string[] | undefined, name: string): string | null {
  if (!setCookie) return null
  for (const raw of setCookie) {
    const match = raw.match(new RegExp(`^${name}=([^;]+)`))
    if (match && match[1]) return decodeURIComponent(match[1])
  }
  return null
}

function mockGoogleIdentity(payload: Record<string, unknown>) {
  vi.spyOn(OAuth2Client.prototype, 'getToken').mockResolvedValue({ tokens: { id_token: 'test-id-token' } } as never)
  vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => payload } as never)
}

async function googleCallback(email: string, sub: string, name = 'Pengguna Google') {
  mockGoogleIdentity({ sub, email, name, email_verified: true })
  const agent = request.agent(app)
  const start = await agent.get('/api/auth/google/start')
  expect(start.status).toBe(302)
  const googleUrl = new URL(start.headers.location)
  const callback = await agent.get('/api/auth/google/callback').query({ code: 'test-code', state: googleUrl.searchParams.get('state') })
  return { agent, callback }
}

beforeAll(async () => {
  if (hasDatabaseUrl) await setupTestSchema()
}, 30000)

beforeEach(() => {
  resetAuthRateLimit()
  process.env.GOOGLE_CLIENT_ID = 'google-client.test'
  process.env.GOOGLE_CLIENT_SECRET = 'google-secret.test'
  process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5173/api/auth/google/callback'
  process.env.APP_URL = 'http://localhost:5173'
})

afterEach(() => {
  vi.restoreAllMocks()
  for (const name of googleEnvNames) {
    if (originalGoogleEnv[name] === undefined) delete process.env[name]
    else process.env[name] = originalGoogleEnv[name]
  }
})

afterAll(async () => {
  if (!hasDatabaseUrl) return
  const pool = getPool()
  if (createdEmails.length) {
    await pool.query('DELETE FROM users WHERE email = ANY($1)', [createdEmails])
  }
  await closePool()
})

describe.skipIf(!hasDatabaseUrl)('Auth & Account API', () => {
  it('OAuth Google menolak state yang tidak cocok dan menghapus cookie alur', async () => {
    const getToken = vi.spyOn(OAuth2Client.prototype, 'getToken')
    const agent = request.agent(app)
    const start = await agent.get('/api/auth/google/start')
    expect(start.status).toBe(302)
    expect(start.headers.location).toContain('accounts.google.com')
    expect(start.headers.location).toContain('code_challenge_method=S256')
    const verifier = extractCookieValue(start.headers['set-cookie'] as unknown as string[] | undefined, 'ascent_google_verifier')
    expect(verifier).toBeTruthy()
    expect((start.headers['set-cookie'] as unknown as string[]).some((cookie) => cookie.includes('Max-Age=600') && cookie.includes('HttpOnly') && cookie.includes('SameSite=Lax'))).toBe(true)
    expect(new URL(start.headers.location).searchParams.get('code_challenge')).toBe(crypto.createHash('sha256').update(verifier!).digest('base64url'))
    const callback = await agent.get('/api/auth/google/callback').query({ code: 'test-code', state: 'state-yang-salah' })
    expect(callback.status).toBe(302)
    expect(callback.headers.location).toBe('http://localhost:5173/masuk?error=google')
    expect((callback.headers['set-cookie'] as unknown as string[]).some((cookie) => cookie.includes('ascent_google_state=;'))).toBe(true)
    expect(getToken).not.toHaveBeenCalled()
  })

  it('OAuth Google menolak email yang belum terverifikasi', async () => {
    const agent = request.agent(app)
    const start = await agent.get('/api/auth/google/start')
    const state = new URL(start.headers.location).searchParams.get('state')
    mockGoogleIdentity({ sub: 'unverified-sub', email: uniqueEmail('unverified'), name: 'Belum Terverifikasi', email_verified: false })
    const callback = await agent.get('/api/auth/google/callback').query({ code: 'test-code', state })
    expect(callback.status).toBe(302)
    expect(callback.headers.location).toBe('http://localhost:5173/masuk?error=google')
  })

  it('OAuth Google membuat user baru, profile kosong, dan sesi token-hash', async () => {
    const email = uniqueEmail('google-new')
    const { agent, callback } = await googleCallback(email, `sub-${crypto.randomBytes(5).toString('hex')}`, 'Google Baru')
    expect(callback.status).toBe(302)
    expect(callback.headers.location).toBe('http://localhost:5173/app')
    expect(OAuth2Client.prototype.getToken).toHaveBeenCalledWith(expect.objectContaining({ code: 'test-code', codeVerifier: expect.any(String) }))
    expect(OAuth2Client.prototype.verifyIdToken).toHaveBeenCalledWith({ idToken: 'test-id-token', audience: 'google-client.test' })
    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe(email)
    expect(me.body.user.name).toBe('Google Baru')
    const pool = getPool()
    const user = await pool.query('SELECT id,password_hash,google_sub FROM users WHERE email=$1', [email])
    expect(user.rows).toHaveLength(1)
    expect(user.rows[0].password_hash).toBeNull()
    expect(user.rows[0].google_sub).toMatch(/^sub-/)
    const profile = await pool.query('SELECT onboarded,name FROM profiles WHERE user_id=$1', [user.rows[0].id])
    expect(profile.rows).toEqual([{ onboarded: false, name: 'Google Baru' }])
    const session = await pool.query('SELECT token_hash FROM sessions WHERE user_id=$1', [user.rows[0].id])
    const cookie = extractCookieValue(callback.headers['set-cookie'] as unknown as string[] | undefined, SESSION_COOKIE)
    expect(session.rows).toHaveLength(1)
    expect(session.rows[0].token_hash).toBe(hashToken(cookie!))
    const exported = await agent.get('/api/account/export')
    expect(exported.status).toBe(200)
    expect(exported.body.user.google_sub).toBeUndefined()
    expect(JSON.stringify(exported.body)).not.toContain('test-id-token')
    expect(JSON.stringify(exported.body)).not.toContain(cookie)
    expect((await agent.post('/api/account/delete')).status).toBe(200)
    expect((await pool.query('SELECT count(*)::int AS count FROM users WHERE id=$1', [user.rows[0].id])).rows[0].count).toBe(0)
  })

  it('OAuth Google menautkan email yang sudah ada tanpa membuat duplikat', async () => {
    const email = uniqueEmail('google-link')
    const registered = await request(app).post('/api/auth/register').send({ name: 'Akun Lama', email, password: 'password123' })
    expect(registered.status).toBe(201)
    const userId = registered.body.user.id
    const { agent, callback } = await googleCallback(email.toUpperCase(), `linked-${crypto.randomBytes(5).toString('hex')}`)
    expect(callback.status).toBe(302)
    expect((await agent.get('/api/auth/me')).body.user.id).toBe(userId)
    const rows = await getPool().query('SELECT id,google_sub FROM users WHERE email=$1', [email])
    expect(rows.rows).toHaveLength(1)
    expect(rows.rows[0].google_sub).toMatch(/^linked-/)
  })

  it('login kedua dengan google_sub yang sama memakai user yang sama', async () => {
    const email = uniqueEmail('google-repeat')
    const sub = `repeat-${crypto.randomBytes(5).toString('hex')}`
    const first = await googleCallback(email, sub)
    const firstId = (await first.agent.get('/api/auth/me')).body.user.id
    const second = await googleCallback(email, sub)
    const secondId = (await second.agent.get('/api/auth/me')).body.user.id
    expect(second.callback.status).toBe(302)
    expect(secondId).toBe(firstId)
    const count = await getPool().query('SELECT count(*)::int AS count FROM users WHERE email=$1', [email])
    expect(count.rows[0].count).toBe(1)
  })

  it('password login Google-only memberi 401 dan pesan identik dengan email tak dikenal', async () => {
    const email = uniqueEmail('google-only')
    await getPool().query('INSERT INTO users (email,name,password_hash,google_sub) VALUES ($1,$2,NULL,$3)', [email, 'Google Only', `only-${crypto.randomBytes(5).toString('hex')}`])
    const [googleOnly, unknown] = await Promise.all([
      request(app).post('/api/auth/login').send({ email, password: 'password123' }),
      request(app).post('/api/auth/login').send({ email: uniqueEmail('unknown'), password: 'password123' }),
    ])
    expect(googleOnly.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(googleOnly.body).toEqual(unknown.body)
    expect(googleOnly.body.error).toBe('Email atau kata sandi salah.')
  })

  it('menolak /api/auth/me tanpa cookie dengan 401', async () => {
    const res = await request(app).get('/api/auth/me')
    expect(res.status).toBe(401)
    expect(res.body.error).toBe('unauthorized')
  })

  it('validasi register email dan password minimal 8 karakter dengan zod', async () => {
    const badEmail = await request(app).post('/api/auth/register').send({
      name: 'Budi',
      email: 'bukan-email',
      password: 'password123',
    })
    expect(badEmail.status).toBe(400)
    expect(badEmail.body.field).toBe('email')

    const shortPw = await request(app).post('/api/auth/register').send({
      name: 'Budi',
      email: uniqueEmail('shortpw'),
      password: '1234567',
    })
    expect(shortPw.status).toBe(400)
    expect(shortPw.body.field).toBe('password')
  })

  it('register membuat user (email lowercase), profile kosong, cookie httpOnly, dan menyimpan token_hash SHA-256', async () => {
    const pool = getPool()
    const rawEmail = `User.Baru.${Date.now()}.${crypto.randomBytes(3).toString('hex')}@Ascent.TEST`
    const lowerEmail = rawEmail.toLowerCase()
    createdEmails.push(lowerEmail)

    const res = await request(app).post('/api/auth/register').send({
      name: 'Sari',
      email: rawEmail,
      password: 'rahasia123',
    })
    expect(res.status).toBe(201)
    expect(res.body.user.email).toBe(lowerEmail)
    expect(res.body.user.name).toBe('Sari')

    const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined
    const token = extractCookieValue(setCookie, SESSION_COOKIE)
    expect(token).toBeTruthy()
    expect(Buffer.from(token!, 'hex').length).toBeGreaterThanOrEqual(32)
    expect(setCookie?.some((c) => /HttpOnly/i.test(c) && /SameSite=Lax/i.test(c))).toBe(true)

    // Verifikasi DB: user, profile kosong, dan session token_hash (bukan token asli)
    const userId = res.body.user.id as string
    const userRow = await pool.query('SELECT email, password_hash FROM users WHERE id = $1', [userId])
    expect(userRow.rows[0].email).toBe(lowerEmail)
    expect(userRow.rows[0].password_hash).toMatch(/^\$argon2id\$/)

    const profRow = await pool.query('SELECT onboarded, name FROM profiles WHERE user_id = $1', [userId])
    expect(profRow.rows).toHaveLength(1)
    expect(profRow.rows[0].onboarded).toBe(false)
    expect(profRow.rows[0].name).toBe('Sari')

    const sessRow = await pool.query('SELECT token_hash FROM sessions WHERE user_id = $1', [userId])
    expect(sessRow.rows).toHaveLength(1)
    expect(sessRow.rows[0].token_hash).toBe(hashToken(token!))
    expect(sessRow.rows[0].token_hash).not.toBe(token)

    // /api/auth/me sukses dengan cookie
    const meRes = await request(app).get('/api/auth/me').set('Cookie', `${SESSION_COOKIE}=${token}`)
    expect(meRes.status).toBe(200)
    expect(meRes.body.user.email).toBe(lowerEmail)
  })

  it('login benar/salah dan membersihkan sesi kedaluwarsa saat login', async () => {
    const pool = getPool()
    const email = uniqueEmail('login')
    const agent = request.agent(app)

    const reg = await agent.post('/api/auth/register').send({
      name: 'Dina',
      email,
      password: 'sandiku123',
    })
    expect(reg.status).toBe(201)
    const userId = reg.body.user.id as string

    // Tambah sesi kedaluwarsa buatan
    await pool.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() - interval '1 hour')`,
      [userId, hashToken('expired-token-sample')]
    )

    // Login password salah -> 401
    const badLogin = await request(app).post('/api/auth/login').send({
      email,
      password: 'salahpassword',
    })
    expect(badLogin.status).toBe(401)
    expect(badLogin.headers['set-cookie']).toBeUndefined()

    // Login benar -> 200 & sesi kedaluwarsa terhapus
    const okLogin = await agent.post('/api/auth/login').send({
      email: email.toUpperCase(),
      password: 'sandiku123',
    })
    expect(okLogin.status).toBe(200)
    expect(okLogin.body.user.email).toBe(email)

    const expiredLeft = await pool.query(
      'SELECT count(*)::int AS cnt FROM sessions WHERE user_id = $1 AND expires_at <= now()',
      [userId]
    )
    expect(expiredLeft.rows[0].cnt).toBe(0)
  })

  it('logout menghapus sesi di database sehingga cookie lama tidak berlaku lagi', async () => {
    const pool = getPool()
    const email = uniqueEmail('logout')
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rafi',
      email,
      password: 'password123',
    })
    const token = extractCookieValue(reg.headers['set-cookie'] as unknown as string[] | undefined, SESSION_COOKIE)!
    const cookieHeader = `${SESSION_COOKIE}=${token}`

    const out = await request(app).post('/api/auth/logout').set('Cookie', cookieHeader)
    expect(out.status).toBe(200)

    const sessLeft = await pool.query('SELECT count(*)::int AS cnt FROM sessions WHERE token_hash = $1', [
      hashToken(token),
    ])
    expect(sessLeft.rows[0].cnt).toBe(0)

    const meAfter = await request(app).get('/api/auth/me').set('Cookie', cookieHeader)
    expect(meAfter.status).toBe(401)
  })

  it('export JSON dan hapus akun tidak menyisakan baris di tabel mana pun (ON DELETE CASCADE)', async () => {
    const pool = getPool()
    const email = uniqueEmail('cascade')
    const agent = request.agent(app)

    const reg = await agent.post('/api/auth/register').send({
      name: 'Nadia',
      email,
      password: 'password123',
    })
    expect(reg.status).toBe(201)
    const userId = reg.body.user.id as string

    // Isi semua tabel data milik user untuk menguji export + ON DELETE CASCADE
    const [, , pmRes] = await Promise.all([
      pool.query(
        `INSERT INTO transactions (user_id, type, amount, category, tx_date, note)
         VALUES ($1, 'income', 3000000, 'gaji', '2026-12-01', 'Gaji')`,
        [userId]
      ),
      pool.query(
        `INSERT INTO score_snapshots (user_id, score, income, expense, cashflow, net_worth, emergency_months, breakdown)
         VALUES ($1, 70, 3000000, 2000000, 1000000, 5000000, 2.5, '{"cashflow":70}'::jsonb)`,
        [userId]
      ),
      pool.query<{ id: string }>(
        `INSERT INTO primary_missions (user_id, bottleneck_id, objective, metric_key, start_value, target_value, deadline)
         VALUES ($1, 'emergency', 'Bangun dana darurat', 'emergencyMonths', 1, 2, '2027-03-01')
         RETURNING id`,
        [userId]
      ),
      pool.query(
        `INSERT INTO ai_outputs (user_id, sig, model, note, hyps, report)
         VALUES ($1, 'sig1', 'test-model', 'Catatan', '[]'::jsonb, '{"accepted":0,"adjusted":[],"rejected":[]}'::jsonb)`,
        [userId]
      ),
      pool.query(
        `INSERT INTO events (user_id, event_name, payload)
         VALUES ($1, 'test_event', '{"ok":true}'::jsonb)`,
        [userId]
      ),
    ])
    await pool.query(
      `INSERT INTO missions (user_id, primary_mission_id, week_start, hyp_id, kind, title, detail)
       VALUES ($1, $2, '2026-11-30', 'habit', 'build', 'Catat harian', 'Catat 7 hari')`,
      [userId, pmRes.rows[0].id]
    )

    const expRes = await agent.get('/api/account/export')
    expect(expRes.status).toBe(200)
    expect(expRes.body.user.email).toBe(email)
    expect(expRes.body.user.password_hash).toBeUndefined()
    expect(expRes.body.transactions).toHaveLength(1)
    expect(expRes.body.scoreSnapshots).toHaveLength(1)
    expect(expRes.body.primaryMissions).toHaveLength(1)
    expect(expRes.body.missions).toHaveLength(1)
    expect(expRes.body.aiOutputs).toHaveLength(1)
    expect(expRes.body.events).toHaveLength(2)
    expect(expRes.body.events.map((event: { event_name: string }) => event.event_name).sort()).toEqual(['signup', 'test_event'])

    const delRes = await agent.post('/api/account/delete')
    expect(delRes.status).toBe(200)

    const meAfter = await agent.get('/api/auth/me')
    expect(meAfter.status).toBe(401)

    const tablesWithUserId = [
      'sessions',
      'profiles',
      'transactions',
      'score_snapshots',
      'primary_missions',
      'missions',
      'ai_outputs',
      'events',
    ]
    const [userCount, ...tableCounts] = await Promise.all([
      pool.query('SELECT count(*)::int AS cnt FROM users WHERE id = $1', [userId]),
      ...tablesWithUserId.map((tbl) => pool.query(`SELECT count(*)::int AS cnt FROM ${tbl} WHERE user_id = $1`, [userId])),
    ])
    expect(userCount.rows[0].cnt).toBe(0)
    for (const res of tableCounts) {
      expect(res.rows[0].cnt).toBe(0)
    }
  })

  it('membatasi percobaan login dengan rate limit 10 per 15 menit dan menolak Origin lintas situs', async () => {
    const email = uniqueEmail('ratelimit')
    for (let i = 0; i < 10; i++) {
      const r = await request(app).post('/api/auth/login').send({
        email,
        password: 'password123',
      })
      expect(r.status).toBe(401)
    }
    const blocked = await request(app).post('/api/auth/login').send({
      email,
      password: 'password123',
    })
    expect(blocked.status).toBe(429)

    const crossOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example')
    expect(crossOrigin.status).toBe(403)
  })
})
