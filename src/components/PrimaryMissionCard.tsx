import { useEffect, useState } from 'react'
import type { PrimaryMission } from '../lib'
import { formatIdDate, useStore } from '../lib'
import type { Metrics } from '../engine'
import { formatMissionChange, formatMissionValue } from '../mission'
import { Field, Meter } from '../ui'

const trackLabel: Record<PrimaryMission['track'], string> = {
  dana_darurat: 'Dana darurat',
  naikkan_penghasilan: 'Naikkan penghasilan',
  rem_pengeluaran: 'Rem pengeluaran',
}

export default function PrimaryMissionCard({ mission, metrics, onView, summary = false }: { mission: PrimaryMission; metrics?: Metrics; onView?: () => void; summary?: boolean }) {
  const { s, saveProfile, reloadState } = useStore()
  const [assets, setAssets] = useState(String(s.profile.assets))
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => setAssets(String(s.profile.assets)), [s.profile.assets])

  const deadline = formatIdDate(mission.deadline)
  const value = formatMissionValue(mission.metricKey, mission.currentValue)
  const target = formatMissionValue(mission.metricKey, mission.targetValue)
  const progress = Math.max(0, Math.min(100, mission.progress))
  const updateSavings = async () => {
    const amount = Number(assets)
    if (!Number.isSafeInteger(amount) || amount < 0) {
      setMessage('Masukkan tabungan berupa nominal rupiah bulat dan tidak negatif.')
      return
    }
    setSaving(true)
    setMessage('')
    const ok = await saveProfile({ assets: amount }, { immediate: true })
    if (ok) {
      await reloadState()
      setMessage('Tabungan tersimpan dan progres dihitung ulang.')
    } else setMessage('Tabungan belum tersimpan. Periksa koneksi lalu coba lagi.')
    setSaving(false)
  }

  if (summary) return <section className="primary-mission-summary" aria-label="Misi utama">
    <div className="row mission-track-line"><span className="badge">{trackLabel[mission.track]}</span><span className="label">Misi utama</span></div>
    <h3 className="card-title flat">{mission.objective}</h3>
    <p className="mission-current-target">{value} dari {target} ({progress}%)</p>
    <Meter value={progress / 100} />
    <small className="mission-start-progress">Perubahan sejak awal misi: {formatMissionChange(mission.metricKey, mission.startValue, mission.currentValue)}.</small>
    <div className="row mission-summary-footer"><span className="label">Tenggat {deadline}</span>{onView && <button className="link" onClick={onView}>Lihat misi</button>}</div>
  </section>

  return <section className="card primary-mission-card">
    <div className="row"><span className="badge">Lintasan: {trackLabel[mission.track]}</span><span className="label">Tenggat {deadline}</span></div>
    <h2 className="card-title">{mission.objective}</h2>
    <p className="mission-current-target">{value} dari {target} ({progress}%)</p>
    <Meter value={progress / 100} />
    <small className="mission-start-progress">Perubahan sejak awal misi: {formatMissionChange(mission.metricKey, mission.startValue, mission.currentValue)}.</small>
    {mission.track === 'dana_darurat' && <Field label="Tabungan saat ini (Rp)" hint={metrics?.essential ? `Setara ${formatMissionValue('emergency_months', mission.currentValue)} kebutuhan pokok per bulan.` : 'Nilai ini dipakai untuk menghitung progres dana darurat.'}>
      <div className="mission-savings-field"><input className="input" type="number" inputMode="numeric" min="0" step="5000" value={assets} onChange={(e) => setAssets(e.target.value)} aria-label="Tabungan saat ini dalam rupiah" /><button className="btn secondary" disabled={saving} onClick={() => void updateSavings()}>{saving ? 'Menyimpan…' : 'Simpan tabungan'}</button></div>
    </Field>}
    {message && <small role="status">{message}</small>}
    {onView && <button className="btn secondary" onClick={onView}>Lihat misi</button>}
  </section>
}
