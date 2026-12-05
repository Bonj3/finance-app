// Autentikasi sesi server: memakai cookie httpOnly + Postgres, tanpa hash atau penyimpanan akun di localStorage.
export interface AuthUser {
  id: string
  email: string
  name: string
}

export const DEMO = { name: 'Azlan', email: 'demo@ascent.id', password: 'ascent123' }
export const DEMO_FREE = { name: 'Azlan (Gratis)', email: 'gratis@ascent.id', password: 'ascent123' }
export const DEMO_EMAILS = [DEMO.email, DEMO_FREE.email] as const

export type AuthField = 'name' | 'email' | 'password' | 'form'
export type AuthResult = { ok: true; user: AuthUser } | { ok: false; field: AuthField; error: string }

async function postJson<T>(url: string, body?: unknown): Promise<{ status: number; data: T | null }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    const data = (await res.json().catch(() => null)) as T | null
    return { status: res.status, data }
  } catch {
    return { status: 0, data: null }
  }
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' })
    if (!res.ok) return null
    const data = (await res.json().catch(() => null)) as { user?: AuthUser } | null
    return data?.user ?? null
  } catch {
    return null
  }
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const { status, data } = await postJson<{ user?: AuthUser; field?: AuthField; error?: string }>('/api/auth/login', {
    email,
    password,
  })
  if (status === 200 && data?.user) return { ok: true, user: data.user }
  if (status === 0) return { ok: false, field: 'form', error: 'Server tidak terjangkau. Pastikan npm run dev berjalan.' }
  return {
    ok: false,
    field: data?.field ?? 'form',
    error: data?.error ?? 'Gagal masuk. Periksa kembali email dan kata sandimu.',
  }
}

export async function register(name: string, email: string, password: string): Promise<AuthResult> {
  const { status, data } = await postJson<{ user?: AuthUser; field?: AuthField; error?: string }>('/api/auth/register', {
    name,
    email,
    password,
  })
  if ((status === 201 || status === 200) && data?.user) return { ok: true, user: data.user }
  if (status === 0) return { ok: false, field: 'form', error: 'Server tidak terjangkau. Pastikan npm run dev berjalan.' }
  return {
    ok: false,
    field: data?.field ?? 'form',
    error: data?.error ?? 'Gagal membuat akun. Coba lagi sebentar lagi.',
  }
}

export async function logout(): Promise<void> {
  await postJson('/api/auth/logout')
}

export async function deleteAccount(): Promise<boolean> {
  const { status } = await postJson('/api/account/delete')
  return status === 200
}

export async function exportAccount(): Promise<unknown> {
  const res = await fetch('/api/account/export', { credentials: 'include' })
  if (!res.ok) throw new Error('Gagal mengekspor data dari server.')
  return res.json()
}
