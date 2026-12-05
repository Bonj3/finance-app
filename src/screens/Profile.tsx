import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight, LogOut } from 'lucide-react'
import { Profile, formatIdDate, rp, useStore } from '../lib'
import { DEMO_EMAILS } from '../auth'
import { Field, MoneyInput } from '../ui'
import { DEMAND } from './Onboarding'
import { Theme, getTheme, setTheme } from '../theme'
import { PLAN_LABEL, isPaidPlan } from '../plans'

const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: 'Ikut sistem' },
  { id: 'light', label: 'Terang' },
  { id: 'dark', label: 'Gelap' },
]

export default function ProfileScreen() {
  const { s, saveProfile, resetDemo, go, email, logout } = useStore()
  const [busy, setBusy] = useState(false)
  const [theme, setThemeState] = useState(getTheme)
  const p = s.profile
  const up = (patch: Partial<Profile>) => void saveProfile(patch)

  return (
    <div className="screen">
      <header className="shell">
        <button className="back" aria-label="Kembali ke beranda" onClick={() => go('home')}>
          <ArrowLeft size={20} />
        </button>
        <button className="link" onClick={logout}>
          <LogOut size={16} /> Keluar
        </button>
      </header>
      <h1 className="title">{p.name || 'Profil'}</h1>
      <p className="sub">{email}</p>

      <div className="profile-grid">
        <div className="profile-col">
          <h2 className="sec">Kemampuan dan waktu</h2>
          <div className="card form">
            <Field label="Nama panggilan">
              <input className="input" value={p.name} onChange={(e) => up({ name: e.target.value })} />
            </Field>
            <Field label="Keterampilan utama">
              <input className="input" value={p.skill} onChange={(e) => up({ skill: e.target.value })} placeholder="Misal: desain grafis" />
            </Field>
            <Field group label="Seberapa sering skill ini dicari?">
              <div className="chips">
                {DEMAND.map((d) => (
                  <button key={d.id} className={'chip' + (p.skillDemand === d.id ? ' on' : '')} aria-pressed={p.skillDemand === d.id} onClick={() => up({ skillDemand: d.id })}>
                    {d.label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={`Waktu luang per minggu: ${p.hoursPerWeek} jam`}>
              <input className="range" type="range" min={0} max={30} value={p.hoursPerWeek} onChange={(e) => up({ hoursPerWeek: +e.target.value })} />
            </Field>
          </div>

          <h2 className="sec">Keuangan</h2>
          <div className="card form">
            <Field label="Tabungan saat ini">
              <MoneyInput value={p.assets} onChange={(n) => up({ assets: n })} />
            </Field>
            <div className="two">
              <Field label="Sisa utang">
                <MoneyInput value={p.debts} onChange={(n) => up({ debts: n })} />
              </Field>
              <Field label="Cicilan per bulan">
                <MoneyInput value={p.debtPayment} onChange={(n) => up({ debtPayment: n })} />
              </Field>
            </div>
            <Field label="Estimasi pendapatan per bulan" hint="Dipakai hanya bila belum ada transaksi tercatat.">
              <MoneyInput value={p.estIncome} onChange={(n) => up({ estIncome: n })} />
            </Field>
            <Field label="Estimasi pengeluaran pokok per bulan">
              <MoneyInput value={p.estEssential} onChange={(n) => up({ estEssential: n })} />
            </Field>
          </div>
          <p className="fine left">Perubahan tersimpan otomatis.</p>
        </div>

        <div className="profile-col">
          <div className="card plan">
            <div>
              <span className="label">Paket</span>
              <h2 className="card-title">Ascent {PLAN_LABEL[p.plan]}</h2>
              <small>
                {p.plan === 'pro'
                  ? 'Semua fitur Plus, laporan bulanan, simulasi, sesi mentor (segera hadir).'
                  : p.plan === 'plus'
                    ? 'Diagnosis penuh tak terbatas, AI, 3 lintasan, misi mingguan.'
                    : 'Pencatatan, metrik dasar, 1 diagnosis penuh/bulan, 1 lintasan.'}
              </small>
            </div>
            <Link className="btn secondary" to="/app/langganan">
              {isPaidPlan(p.plan) ? 'Kelola paket' : 'Lihat paket'}
            </Link>
          </div>

          <div className="card form" aria-label="Riwayat langganan">
            <h2 className="card-title flat">Riwayat langganan</h2>
            {!s.subscriptions?.length ? (
              <p className="fine left">Belum ada riwayat langganan uji.</p>
            ) : (
              <dl className="list metrics sub-history-list">
                {s.subscriptions.map((sub) => (
                  <div key={sub.id}>
                    <dt>
                      Ascent {PLAN_LABEL[sub.plan]} · <span className="badge">{sub.mode === 'test' ? 'uji' : sub.mode}</span>
                      <small>
                        Mulai {formatIdDate(sub.startedAt.slice(0, 10))}
                        {sub.cancelledAt ? ` · Batal ${formatIdDate(sub.cancelledAt.slice(0, 10))}` : ''}
                      </small>
                    </dt>
                    <dd className="num">
                      {rp(sub.priceIdr)}
                      <small>{sub.status === 'active' ? 'Aktif' : 'Dibatalkan'}</small>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <h2 className="sec">Tampilan</h2>
          <div className="card slim">
            <div className="seg" role="group" aria-label="Tema tampilan">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={theme === t.id ? 'on' : ''}
                  aria-pressed={theme === t.id}
                  onClick={() => {
                    setTheme(t.id)
                    setThemeState(t.id)
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <h2 className="sec">Datamu</h2>
          <button className="btn secondary block" onClick={() => go('privacy')}>Kelola Data & Privasi</button>
          <div className="card form">
            {DEMO_EMAILS.includes(email as (typeof DEMO_EMAILS)[number]) && (
              <button
                className="btn secondary block"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    await resetDemo()
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                Kembalikan data contoh
              </button>
            )}
          </div>

          <h2 className="sec">Informasi Ascent</h2>
          <div className="card list profile-links">
            <Link to="/cara-kerja">
              <span>Cara kerja & perhitungan skor</span>
              <ChevronRight size={16} />
            </Link>
            <Link to="/keamanan">
              <span>Keamanan & privasi data</span>
              <ChevronRight size={16} />
            </Link>
            <Link to="/faq">
              <span>Pertanyaan umum (FAQ)</span>
              <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
