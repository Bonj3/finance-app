import { FormEvent, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { DEMO, login, register } from '../auth'
import { Field, Mark } from '../ui'

export default function Auth({ onAuth }: { onAuth: (email: string) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState<{ field: string; error: string } | null>(null)
  const isLogin = mode === 'login'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = isLogin ? login(email, password) : register(name, email, password)
    if (r.ok) onAuth(r.email)
    else setErr(r)
  }
  const swap = (m: typeof mode) => {
    setMode(m)
    setErr(null)
  }
  const errFor = (f: string) => (err?.field === f ? err.error : undefined)

  return (
    <div className="screen auth">
      <div className="brand">
        <Mark size={26} />
        <span>Ascent</span>
      </div>

      <div className="auth-head">
        <h1 className="title xl">{isLogin ? 'Masuk' : 'Buat akun'}</h1>
        <p className="lede">Cari tahu kenapa uangmu belum bertambah, lalu uji penyebabnya lewat aksi kecil tiap minggu.</p>
      </div>

      <form className="card form" onSubmit={submit} noValidate>
        {!isLogin && (
          <Field label="Nama panggilan" error={errFor('name')}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </Field>
        )}
        <Field label="Email" error={errFor('email')}>
          <input className="input" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" />
        </Field>
        <Field htmlFor="pw" label="Kata sandi" error={errFor('password')} hint={isLogin ? undefined : 'Minimal 6 karakter.'}>
          <div className="input with-btn">
            <input id="pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isLogin ? 'current-password' : 'new-password'} />
            <button type="button" aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} onClick={() => setShow(!show)}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>
        <button className="btn primary block" type="submit">
          {isLogin ? 'Masuk' : 'Daftar'}
        </button>
      </form>

      {isLogin && (
        <div className="demo">
          <div>
            <b>Akun demo</b>
            <span>{DEMO.email}</span>
            <span>Sandi: {DEMO.password}</span>
          </div>
          <button
            className="btn quiet"
            type="button"
            onClick={() => {
              const r = login(DEMO.email, DEMO.password)
              if (r.ok) onAuth(r.email)
            }}
          >
            Masuk sebagai demo
          </button>
        </div>
      )}

      <p className="switch">
        {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
        <button type="button" className="link" onClick={() => swap(isLogin ? 'register' : 'login')}>
          {isLogin ? 'Daftar' : 'Masuk'}
        </button>
      </p>
      <p className="fine">Akun dan datamu tersimpan di perangkat ini saja. Ascent tidak menjanjikan hasil pendapatan dan tidak menjual produk keuangan.</p>
    </div>
  )
}
