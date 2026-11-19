// Akun lokal: tersimpan di perangkat ini saja (localStorage), tanpa server.
// Ini cukup untuk memisahkan data antar-akun di satu perangkat, BUKAN keamanan sungguhan —
// hash di bawah bukan kriptografi kuat. Versi produksi harus memakai backend + hashing standar.
import { clearState, emptyState, loadState, saveState } from './lib'
import { demoState } from './seed'

interface User {
  name: string
  salt: string
  hash: string
}
const USERS = 'ascent-users-v1'
const SESSION = 'ascent-session-v1'

export const DEMO = { name: 'Azlan', email: 'demo@ascent.id', password: 'ascent123' }

function cyrb53(str: string) {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}
function hashPassword(password: string, salt: string) {
  let h = salt + password
  for (let i = 0; i < 500; i++) h = cyrb53(h + salt + i)
  return h
}

function readUsers(): Record<string, User> {
  try {
    return JSON.parse(localStorage.getItem(USERS) || '{}')
  } catch {
    return {}
  }
}
function writeUsers(u: Record<string, User>) {
  try {
    localStorage.setItem(USERS, JSON.stringify(u))
  } catch {
    /* abaikan */
  }
}
const norm = (email: string) => email.trim().toLowerCase()

function addUser(name: string, email: string, password: string) {
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36)
  writeUsers({ ...readUsers(), [email]: { name, salt, hash: hashPassword(password, salt) } })
}

/** Pastikan akun demo selalu tersedia beserta data contohnya. */
export function seedDemo() {
  if (readUsers()[DEMO.email]) return
  addUser(DEMO.name, DEMO.email, DEMO.password)
  saveState(DEMO.email, demoState())
}

export function currentEmail(): string | null {
  try {
    const e = localStorage.getItem(SESSION)
    return e && readUsers()[e] ? e : null
  } catch {
    return null
  }
}
function setSession(email: string | null) {
  try {
    email ? localStorage.setItem(SESSION, email) : localStorage.removeItem(SESSION)
  } catch {
    /* abaikan */
  }
}

export type AuthResult = { ok: true; email: string } | { ok: false; field: 'name' | 'email' | 'password'; error: string }

export function login(emailRaw: string, password: string): AuthResult {
  const email = norm(emailRaw)
  const u = readUsers()[email]
  if (!u) return { ok: false, field: 'email', error: 'Email ini belum terdaftar di perangkat ini.' }
  if (u.hash !== hashPassword(password, u.salt)) return { ok: false, field: 'password', error: 'Kata sandi salah.' }
  setSession(email)
  return { ok: true, email }
}

export function register(nameRaw: string, emailRaw: string, password: string): AuthResult {
  const name = nameRaw.trim()
  const email = norm(emailRaw)
  if (!name) return { ok: false, field: 'name', error: 'Isi nama panggilanmu.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, field: 'email', error: 'Format email belum benar.' }
  if (password.length < 6) return { ok: false, field: 'password', error: 'Kata sandi minimal 6 karakter.' }
  if (readUsers()[email]) return { ok: false, field: 'email', error: 'Email ini sudah terdaftar. Silakan masuk.' }
  addUser(name, email, password)
  if (!loadState(email).onboarded) saveState(email, { ...emptyState, profile: { ...emptyState.profile, name } })
  setSession(email)
  return { ok: true, email }
}

export const logout = () => setSession(null)

export function deleteAccount(email: string) {
  const u = readUsers()
  delete u[email]
  writeUsers(u)
  clearState(email)
  setSession(null)
}
