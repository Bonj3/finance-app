import crypto from 'node:crypto'
import argon2 from 'argon2'
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { getPool } from './db/pool'

export const SESSION_COOKIE = 'ascent_session'
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const RATE_WINDOW_MS = 15 * 60 * 1000
const RATE_MAX_ATTEMPTS = 10
const GOOGLE_STATE_COOKIE = 'ascent_google_state'
const GOOGLE_VERIFIER_COOKIE = 'ascent_google_verifier'
const GOOGLE_FLOW_MAX_AGE_MS = 10 * 60 * 1000
const DUMMY_PASSWORD_HASH = argon2.hash('ascent-password-login-dummy', { type: argon2.argon2id })

export interface AuthUser {
  id: string
  email: string
  name: string
}

declare global {
  namespace Express {
    interface Request {
      userId?: string
      user?: AuthUser
    }
  }
}

const RegisterSchema = z.object({
  name: z.string().trim().min(1, 'Isi nama panggilanmu.').max(80, 'Nama maksimal 80 karakter.'),
  email: z.string().trim().toLowerCase().email('Format email belum benar.').max(254, 'Email terlalu panjang.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128, 'Kata sandi maksimal 128 karakter.'),
})

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email belum benar.').max(254, 'Email terlalu panjang.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128, 'Kata sandi maksimal 128 karakter.'),
})

const rateStore = new Map<string, { count: number; resetAt: number }>()

/** Mengosongkan state rate limiter (dipakai untuk isolasi antar tes). */
export function resetAuthRateLimit() {
  rateStore.clear()
}

function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown'
}

export function authRateLimit(bucket: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    const key = `${bucket}:${clientIp(req)}`
    const entry = rateStore.get(key)
    if (!entry || entry.resetAt <= now) {
      rateStore.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
      next()
      return
    }
    if (entry.count >= RATE_MAX_ATTEMPTS) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      res.status(429).json({
        field: 'form',
        error: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.',
      })
      return
    }
    entry.count++
    next()
  }
}

/** Tolak request mutasi lintas-origin yang mencurigakan sebagai proteksi tambahan atas SameSite=Lax. */
export function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next()
    return
  }
  const origin = req.headers.origin
  if (!origin) {
    next()
    return
  }
  try {
    const originHost = new URL(origin).hostname.toLowerCase()
    const hostHeader = (req.headers.host || '').split(':')[0].toLowerCase()
    const allowed = new Set(['localhost', '127.0.0.1', '::1', '[::1]', ...(hostHeader ? [hostHeader] : [])])
    if (!allowed.has(originHost)) {
      res.status(403).json({ error: 'forbidden_origin' })
      return
    }
    next()
  } catch {
    res.status(403).json({ error: 'forbidden_origin' })
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  }
}

export function clearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }
}

function zodFieldError(err: z.ZodError): { field: string; error: string } {
  const issue = err.issues[0]
  const key = typeof issue?.path?.[0] === 'string' ? issue.path[0] : 'form'
  return { field: key, error: issue?.message || 'Data yang dikirim tidak valid.' }
}

/** Middleware autentikasi: membaca cookie sesi, verifikasi SHA-256 token di DB, dan mengisi req.userId. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = typeof req.cookies?.[SESSION_COOKIE] === 'string' ? req.cookies[SESSION_COOKIE] : ''
  if (!token) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }

  try {
    const pool = getPool()
    const tokenHash = hashToken(token)
    const { rows } = await pool.query<{
      session_id: string
      user_id: string
      email: string
      name: string
    }>(
      `UPDATE sessions s
       SET last_seen_at = now()
       FROM users u
       WHERE s.user_id = u.id
         AND s.token_hash = $1
         AND s.expires_at > now()
       RETURNING s.id AS session_id, s.user_id, u.email, u.name`,
      [tokenHash]
    )

    const row = rows[0]
    if (!row) {
      res.clearCookie(SESSION_COOKIE, clearCookieOptions())
      res.status(401).json({ error: 'unauthorized' })
      return
    }

    req.userId = row.user_id
    req.user = { id: row.user_id, email: row.email, name: row.name }
    next()
  } catch (err) {
    console.error('[ascent] requireAuth', err)
    res.status(500).json({ error: 'internal' })
  }
}

export const authRouter = Router()

function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim())
}

function googleRedirect(path: string) {
  const appUrl = process.env.APP_URL?.trim() || 'http://localhost:5173'
  return new URL(path, appUrl).toString()
}

function googleFlowCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/google',
    maxAge: GOOGLE_FLOW_MAX_AGE_MS,
  }
}

function googleClient() {
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
}

authRouter.get('/config', (_req, res) => {
  res.status(200).json({ google: googleConfigured() })
})

authRouter.get('/google/start', authRateLimit('login'), (_req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim()
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET?.trim() || !redirectUri) {
    res.redirect(302, googleRedirect('/masuk?error=google'))
    return
  }

  const state = crypto.randomBytes(32).toString('base64url')
  const verifier = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  const client = googleClient()
  const url = client.generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    state,
    code_challenge: challenge,
    code_challenge_method: CodeChallengeMethod.S256,
    prompt: 'select_account',
  })
  res.cookie(GOOGLE_STATE_COOKIE, state, googleFlowCookieOptions())
  res.cookie(GOOGLE_VERIFIER_COOKIE, verifier, googleFlowCookieOptions())
  res.redirect(302, url)
})

authRouter.get('/google/callback', authRateLimit('login'), async (req, res) => {
  const stateCookie = req.cookies?.[GOOGLE_STATE_COOKIE]
  const verifier = req.cookies?.[GOOGLE_VERIFIER_COOKIE]
  const stateParam = typeof req.query.state === 'string' ? req.query.state : ''
  const clearOptions = { ...googleFlowCookieOptions(), maxAge: undefined }
  res.clearCookie(GOOGLE_STATE_COOKIE, clearOptions)
  res.clearCookie(GOOGLE_VERIFIER_COOKIE, clearOptions)

  const stateMatches = typeof stateCookie === 'string' && stateParam.length === stateCookie.length &&
    crypto.timingSafeEqual(Buffer.from(stateParam), Buffer.from(stateCookie))
  if (!stateMatches || typeof verifier !== 'string' || !verifier || typeof req.query.code !== 'string') {
    res.redirect(302, googleRedirect('/masuk?error=google'))
    return
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET?.trim() || !process.env.GOOGLE_REDIRECT_URI?.trim()) {
      res.redirect(302, googleRedirect('/masuk?error=google'))
      return
    }
    const client = googleClient()
    const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: verifier })
    if (!tokens.id_token) {
      res.redirect(302, googleRedirect('/masuk?error=google'))
      return
    }
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId })
    const payload = ticket.getPayload()
    if (!payload || payload.email_verified !== true || !payload.sub || !payload.email) {
      res.redirect(302, googleRedirect('/masuk?error=google'))
      return
    }

    const email = payload.email.trim().toLowerCase()
    const name = payload.name?.trim().slice(0, 80) || email.split('@')[0] || 'Pengguna Ascent'
    const pool = getPool()
    const db = await pool.connect()
    try {
      await db.query('BEGIN')
      let user = (await db.query<AuthUser>('SELECT id,email,name FROM users WHERE google_sub=$1', [payload.sub])).rows[0]
      if (!user) {
        const byEmail = (await db.query<AuthUser & { google_sub: string | null }>('SELECT id,email,name,google_sub FROM users WHERE email=$1 FOR UPDATE', [email])).rows[0]
        if (byEmail) {
          if (byEmail.google_sub && byEmail.google_sub !== payload.sub) throw new Error('google_link_conflict')
          const linked = await db.query<AuthUser>('UPDATE users SET google_sub=$1 WHERE id=$2 RETURNING id,email,name', [payload.sub, byEmail.id])
          user = linked.rows[0]
        } else {
          const inserted = await db.query<AuthUser>(
            'INSERT INTO users (email,name,password_hash,google_sub) VALUES ($1,$2,NULL,$3) RETURNING id,email,name',
            [email, name, payload.sub]
          )
          user = inserted.rows[0]
          await db.query('INSERT INTO profiles (user_id,name) VALUES ($1,$2)', [user.id, name])
          await db.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'signup',$2::jsonb)`, [user.id, JSON.stringify({ method: 'google' })])
        }
      }

      const token = generateSessionToken()
      const tokenHash = hashToken(token)
      const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS)
      await db.query('DELETE FROM sessions WHERE user_id=$1 AND expires_at<=now()', [user.id])
      await db.query('INSERT INTO sessions (user_id,token_hash,expires_at) VALUES ($1,$2,$3)', [user.id, tokenHash, expiresAt])
      await db.query('COMMIT')
      res.cookie(SESSION_COOKIE, token, sessionCookieOptions())
      res.redirect(302, googleRedirect('/app'))
    } catch (err) {
      await db.query('ROLLBACK').catch(() => {})
      throw err
    } finally {
      db.release()
    }
  } catch (err) {
    console.error('[ascent] Google OAuth callback', err)
    res.redirect(302, googleRedirect('/masuk?error=google'))
  }
})

authRouter.post('/register', authRateLimit('register'), async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(zodFieldError(parsed.error))
    return
  }

  const { name, email, password } = parsed.data
  const pool = getPool()
  const client = await pool.connect()

  try {
    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rows.length > 0) {
      res.status(409).json({ field: 'email', error: 'Email ini sudah terdaftar. Silakan masuk.' })
      return
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id })
    const token = generateSessionToken()
    const tokenHash = hashToken(token)
    const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS)

    await client.query('BEGIN')
    const userRes = await client.query<AuthUser>(
      `INSERT INTO users (email, name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, name`,
      [email, name, passwordHash]
    )
    const user = userRes.rows[0]

    await client.query(
      `INSERT INTO profiles (user_id, name)
       VALUES ($1, $2)`,
      [user.id, name]
    )
    await client.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'signup',$2::jsonb)`, [user.id, JSON.stringify({ method: 'password' })])

    await client.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt]
    )
    await client.query('COMMIT')

    res.cookie(SESSION_COOKIE, token, sessionCookieOptions())
    res.status(201).json({ user })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === '23505') {
      res.status(409).json({ field: 'email', error: 'Email ini sudah terdaftar. Silakan masuk.' })
      return
    }
    console.error('[ascent] /api/auth/register', err)
    res.status(500).json({ field: 'form', error: 'Terjadi gangguan pada server. Coba lagi.' })
  } finally {
    client.release()
  }
})

authRouter.post('/login', authRateLimit('login'), async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json(zodFieldError(parsed.error))
    return
  }

  const { email, password } = parsed.data
  const pool = getPool()

  try {
    const { rows } = await pool.query<{ id: string; email: string; name: string; password_hash: string | null }>(
      'SELECT id, email, name, password_hash FROM users WHERE email = $1',
      [email]
    )
    const row = rows[0]
    const hashToVerify = row?.password_hash ?? await DUMMY_PASSWORD_HASH
    const passwordMatches = await argon2.verify(hashToVerify, password)
    if (!row || !row.password_hash || !passwordMatches) {
      res.status(401).json({ field: 'password', error: 'Email atau kata sandi salah.' })
      return
    }

    const token = generateSessionToken()
    const tokenHash = hashToken(token)
    const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS)

    await pool.query('DELETE FROM sessions WHERE user_id = $1 AND expires_at <= now()', [row.id])
    await pool.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [row.id, tokenHash, expiresAt]
    )

    res.cookie(SESSION_COOKIE, token, sessionCookieOptions())
    res.status(200).json({ user: { id: row.id, email: row.email, name: row.name } })
  } catch (err) {
    console.error('[ascent] /api/auth/login', err)
    res.status(500).json({ field: 'form', error: 'Terjadi gangguan pada server. Coba lagi.' })
  }
})

authRouter.post('/logout', async (req, res) => {
  const token = typeof req.cookies?.[SESSION_COOKIE] === 'string' ? req.cookies[SESSION_COOKIE] : ''
  try {
    if (token) {
      await getPool().query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)])
    }
    res.clearCookie(SESSION_COOKIE, clearCookieOptions())
    res.status(200).json({ ok: true })
  } catch (err) {
    console.error('[ascent] /api/auth/logout', err)
    res.status(500).json({ error: 'internal' })
  }
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user })
})
