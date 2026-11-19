import { useState } from 'react'
import { ArrowLeft, Download, LogOut } from 'lucide-react'
import { Profile, useStore, ymd } from '../lib'
import { DEMO } from '../auth'
import { demoState } from '../seed'
import { Field, MoneyInput } from '../ui'
import { DEMAND } from './Onboarding'
import { Theme, getTheme, setTheme } from '../theme'

const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: 'Ikut sistem' },
  { id: 'light', label: 'Terang' },
  { id: 'dark', label: 'Gelap' },
]

export default function ProfileScreen() {
  const { s, set, open, go, email, logout, removeAccount } = useStore()
  const [confirm, setConfirm] = useState(false)
  const [theme, setThemeState] = useState(getTheme)
  const p = s.profile
  const up = (patch: Partial<Profile>) => set((x) => ({ ...x, profile: { ...x.profile, ...patch } }))

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `ascent-data-${ymd(new Date())}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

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

      <div className="card plan">
        <div>
          <span className="label">Paket</span>
          <h2 className="card-title">{p.plan === 'plus' ? 'Ascent Plus' : 'Ascent Gratis'}</h2>
          <small>{p.plan === 'plus' ? 'Semua hipotesis, misi mingguan, reassessment.' : 'Pencatatan, metrik dasar, satu hipotesis.'}</small>
        </div>
        <button className="btn quiet" onClick={() => open('plus')}>
          {p.plan === 'plus' ? 'Kelola' : 'Lihat Plus'}
        </button>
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

      <h2 className="sec">Datamu</h2>
      <div className="card form">
        <p>
          Transaksi dan profilmu tersimpan di perangkat ini saja. Bila kamu memakai Pendamping AI, hanya ringkasan angka, skill, dan jam luang yang dikirim ke penyedia AI untuk
          diproses. Kamu berhak mengekspor dan menghapus datamu kapan pun (UU 27/2022 tentang Pelindungan Data Pribadi).
        </p>
        {p.aiConsent && (
          <button className="btn quiet block" onClick={() => set((x) => ({ ...x, ai: null, profile: { ...x.profile, aiConsent: false } }))}>
            Cabut izin Pendamping AI
          </button>
        )}
        <button className="btn quiet block" onClick={exportData}>
          <Download size={16} /> Ekspor data (JSON)
        </button>
        {email === DEMO.email && (
          <button className="btn quiet block" onClick={() => set(() => demoState())}>
            Kembalikan data contoh
          </button>
        )}
      </div>

      <div className="card form">
        {confirm ? (
          <>
            <p>
              <b>Hapus akun {email} beserta semua transaksi, diagnosis, dan misinya?</b> Ini tidak bisa dibatalkan.
            </p>
            <div className="two">
              <button className="btn quiet" onClick={() => setConfirm(false)}>
                Batal
              </button>
              <button className="btn danger" onClick={removeAccount}>
                Ya, hapus
              </button>
            </div>
          </>
        ) : (
          <button className="btn danger-text block" onClick={() => setConfirm(true)}>
            Hapus akun dan semua data
          </button>
        )}
      </div>
    </div>
  )
}
