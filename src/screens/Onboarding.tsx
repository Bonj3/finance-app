import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Demand, Profile, useStore } from '../lib'
import { Field, Mark, MoneyInput } from '../ui'

export const DEMAND: { id: Demand; label: string }[] = [
  { id: 'low', label: 'Jarang dicari' },
  { id: 'mid', label: 'Lumayan' },
  { id: 'high', label: 'Sering dicari' },
  { id: 'unknown', label: 'Belum tahu' },
]

export default function Onboarding() {
  const { s, saveProfile, logout } = useStore()
  const [p, setP] = useState<Profile>(s.profile)
  const [busy, setBusy] = useState(false)
  const up = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }))

  const finish = async () => {
    if (busy) return
    setBusy(true)
    try {
      await saveProfile(p, { onboarded: true, immediate: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen onb">
      <div className="brand">
        <Mark size={26} />
        <span>Ascent</span>
        <button className="link push" onClick={logout}>
          Keluar
        </button>
      </div>
      <div className="auth-head">
        <h1 className="title xl">Kenalan dulu{p.name ? `, ${p.name}` : ''}</h1>
        <p className="lede">Angka kasar tidak apa-apa. Dari sini Ascent menghitung hambatan utamamu, dan semuanya bisa diubah di profil.</p>
      </div>

      <h2 className="sec">Uangmu sebulan</h2>
      <div className="card form">
        <Field label="Pendapatan per bulan">
          <MoneyInput value={p.estIncome} onChange={(n) => up({ estIncome: n })} />
        </Field>
        <Field label="Pengeluaran pokok per bulan" hint="Makan, tempat tinggal, transportasi, tagihan, cicilan.">
          <MoneyInput value={p.estEssential} onChange={(n) => up({ estEssential: n })} />
        </Field>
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
      </div>

      <h2 className="sec">Kemampuan dan waktumu</h2>
      <div className="card form">
        <Field label="Keterampilan utama">
          <input className="input" value={p.skill} onChange={(e) => up({ skill: e.target.value })} placeholder="Misal: desain grafis" />
        </Field>
        <Field group label="Seberapa sering skill ini dicari?">
          <div className="chips">
            {DEMAND.map((d) => (
              <button key={d.id} type="button" className={'chip' + (p.skillDemand === d.id ? ' on' : '')} aria-pressed={p.skillDemand === d.id} onClick={() => up({ skillDemand: d.id })}>
                {d.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label={`Waktu luang per minggu: ${p.hoursPerWeek} jam`}>
          <input className="range" type="range" min={0} max={30} value={p.hoursPerWeek} onChange={(e) => up({ hoursPerWeek: +e.target.value })} />
        </Field>
      </div>

      <button className="btn primary block" disabled={busy} onClick={finish}>
        {busy ? 'Menyimpan...' : 'Lihat diagnosis pertamaku'} <ArrowRight size={18} />
      </button>
    </div>
  )
}
