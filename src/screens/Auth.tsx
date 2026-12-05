import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Eye, EyeOff, UserRound } from 'lucide-react'
import { AuthUser, login, register } from '../auth'
import { usePageMeta } from '../meta'
import { Field, Mark } from '../ui'

const HIGHLIGHTS = [
  'Diagnosis hambatan utama dari angka keuanganmu',
  'Satu mission mingguan yang jelas dan terukur',
  'Datamu bisa diekspor dan dihapus kapan saja',
]

export default function Auth({
  mode,
  onAuth,
}: {
  mode: 'login' | 'register'
  onAuth: (user: AuthUser) => void
}) {
  const isLogin = mode === 'login'
  usePageMeta(
    isLogin ? 'Masuk — Ascent' : 'Daftar — Ascent',
    isLogin
      ? 'Masuk ke akun Ascent milikmu untuk melanjutkan diagnosis dan misi mingguan.'
      : 'Buat akun Ascent gratis untuk mulai memantau arus kas dan menemukan hambatan keuanganmu.',
    isLogin ? '/masuk' : '/daftar'
  )

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<{ field: string; error: string } | null>(null)
  const [googleEnabled, setGoogleEnabled] = useState(false)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | null = null
    const loadConfig = async (attempt = 0) => {
      try {
        const res = await fetch('/api/auth/config')
        if (!res.ok) throw new Error('config_unavailable')
        const data = (await res.json()) as { google?: boolean }
        if (active) setGoogleEnabled(data.google === true)
      } catch {
        if (!active) return
        if (attempt < 4) {
          timer = setTimeout(() => void loadConfig(attempt + 1), 800)
        } else {
          setGoogleEnabled(false)
        }
      }
    }
    void loadConfig()
    return () => {
      active = false
      if (timer) clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setErr(params.get('error') === 'google'
      ? { field: 'form', error: 'Masuk dengan Google belum berhasil. Coba lagi atau gunakan email dan kata sandi.' }
      : null)
  }, [mode])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr(null)
    try {
      const r = isLogin ? await login(email, password) : await register(name, email, password)
      if (r.ok) onAuth(r.user)
      else setErr({ field: r.field, error: r.error })
    } finally {
      setBusy(false)
    }
  }

  const errFor = (f: string) => (err?.field === f ? err.error : undefined)

  return (
    <div className="auth-split">
      <aside className="auth-panel">
        <div className="auth-panel-circles" aria-hidden="true">
          <i />
          <i />
        </div>
        <div className="auth-panel-inner">
          <Link className="auth-brand" to="/">
            <Mark size={26} />
            <span>Ascent</span>
          </Link>
          <div className="auth-panel-copy">
            <h1>{isLogin ? 'Selamat datang kembali' : 'Mulai pahami arah keuanganmu'}</h1>
            <p>Cari tahu kenapa uangmu belum bertambah, lalu uji penyebabnya lewat aksi kecil tiap minggu.</p>
          </div>
          <ul className="auth-bullets">
            {HIGHLIGHTS.map((item) => (
              <li key={item}>
                <Check size={16} strokeWidth={2.8} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-box">
          <div className="auth-head">
            <h2 className="title xl">{isLogin ? 'Masuk' : 'Buat akun'}</h2>
            <p className="lede">
              {isLogin
                ? 'Masuk untuk melihat diagnosis dan progres misimu.'
                : 'Daftar gratis untuk menyimpan hasil diagnosis dan progres mingguan.'}
            </p>
          </div>

          <form className="card form auth-card" onSubmit={submit} noValidate aria-live="polite">
            {!isLogin && (
              <Field label="Nama panggilan" error={errFor('name')}>
                <input
                  className="input auth-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="given-name"
                  disabled={busy}
                />
              </Field>
            )}
            <Field label="Email" error={errFor('email')}>
              <input
                className="input auth-input"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoCapitalize="none"
                disabled={busy}
              />
            </Field>
            <Field
              htmlFor="pw"
              label="Kata sandi"
              error={errFor('password')}
              hint={isLogin ? undefined : 'Minimal 8 karakter.'}
            >
              <div className="input auth-input with-btn with-text-btn">
                <input
                  id="pw"
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  disabled={busy}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  disabled={busy}
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  <span>{show ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>
            </Field>
            {err?.field === 'form' && (
              <p className="hint-box warn" role="alert">
                {err.error}
              </p>
            )}
            <button className="btn primary block" type="submit" disabled={busy}>
              {busy ? 'Memproses...' : isLogin ? 'Masuk' : 'Daftar'}
            </button>
          </form>

          {googleEnabled && (
            <>
              <div className="auth-or" role="separator">
                <span>atau</span>
              </div>
              <a className="btn secondary block google-login" href="/api/auth/google/start">
                <UserRound size={17} aria-hidden="true" /> Masuk dengan Google
              </a>
            </>
          )}

          <p className="switch">
            {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
            <Link className="link" to={isLogin ? '/daftar' : '/masuk'}>
              {isLogin ? 'Daftar' : 'Masuk'}
            </Link>
          </p>
          <p className="fine">
            <Link className="link" to="/">
              Kembali ke beranda
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
