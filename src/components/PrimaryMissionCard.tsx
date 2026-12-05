import { useEffect, useState } from 'react'
import type { PrimaryMission } from '../lib'
import { formatIdDate, useStore } from '../lib'
import type { Metrics } from '../engine'
import {
  MISSION_TRACKS,
  canRaiseMissionTarget,
  formatMissionExceeded,
  formatMissionValue,
  isPrimaryMissionReached,
  type MissionTrack,
} from '../mission'
import { Field, Meter } from '../ui'

const trackLabel: Record<PrimaryMission['track'], string> = {
  dana_darurat: 'Dana darurat',
  naikkan_penghasilan: 'Naikkan penghasilan',
  rem_pengeluaran: 'Rem pengeluaran',
}

export default function PrimaryMissionCard({
  mission,
  metrics,
  onView,
  onChooseTrack,
  summary = false,
}: {
  mission: PrimaryMission
  metrics?: Metrics
  onView?: () => void
  onChooseTrack?: () => void
  summary?: boolean
}) {
  const { s, saveProfile, reloadState } = useStore()
  const [assets, setAssets] = useState(String(s.profile.assets))
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [showTracks, setShowTracks] = useState(false)
  useEffect(() => setAssets(String(s.profile.assets)), [s.profile.assets])

  const deadline = formatIdDate(mission.deadline)
  const value = formatMissionValue(mission.metricKey, mission.currentValue)
  const target = formatMissionValue(mission.metricKey, mission.targetValue)
  const progress = Math.max(0, Math.min(100, mission.progress))
  const reached = mission.status === 'achieved' || isPrimaryMissionReached(mission, mission.currentValue)
  const canRaise = canRaiseMissionTarget(mission, mission.currentValue)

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

  const raiseTarget = async () => {
    setActionBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/primary-mission/raise-target', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage(body?.message || 'Target belum bisa dinaikkan. Coba pilih lintasan lain.')
        return
      }
      await reloadState()
      setShowTracks(false)
      setMessage('Target baru diaktifkan.')
    } catch {
      setMessage('Gagal menaikkan target. Coba lagi.')
    } finally {
      setActionBusy(false)
    }
  }

  const selectTrack = async (track: MissionTrack) => {
    setActionBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/primary-mission/track', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage(body?.message || 'Lintasan belum tersimpan. Coba lagi.')
        return
      }
      await reloadState()
      setShowTracks(false)
    } catch {
      setMessage('Lintasan belum tersimpan. Coba lagi.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleChooseTrack = () => {
    if (onChooseTrack) {
      onChooseTrack()
      return
    }
    setShowTracks((v) => !v)
  }

  const achievedControls = reached ? (
    <div className="mission-achieved-box">
      <p className="mission-exceeded">{formatMissionExceeded(mission.metricKey, mission.currentValue, mission.targetValue)}</p>
      {!canRaise && <small className="fine left">Batas aman 6 bulan sudah tercapai. Pilih lintasan lain untuk fokus berikutnya.</small>}
      <div className="two mission-achieved-actions">
        {canRaise && (
          <button type="button" className="btn primary" disabled={actionBusy} onClick={() => void raiseTarget()}>
            {actionBusy ? 'Memproses…' : 'Naikkan target'}
          </button>
        )}
        <button type="button" className="btn secondary" disabled={actionBusy} onClick={handleChooseTrack}>
          Pilih lintasan lain
        </button>
      </div>
      {showTracks && (
        <div className="mission-inline-tracks" role="group" aria-label="Pilih lintasan lain">
          {MISSION_TRACKS.filter((t) => t.id !== mission.track).map((track) => (
            <button
              key={track.id}
              type="button"
              className="card mission-track-option"
              disabled={actionBusy}
              onClick={() => void selectTrack(track.id)}
            >
              <b>{track.title}</b>
              <span>{track.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null

  if (summary)
    return (
      <section className="card home-primary-mission" aria-label="Misi utama">
        <div className="row mission-track-line">
          <div className="row">
            <span className="badge">{trackLabel[mission.track]}</span>
            {reached && <span className="badge badge-pos">Tercapai</span>}
          </div>
          <span className="label">Misi utama</span>
        </div>
        <h3 className="card-title flat">{mission.objective}</h3>
        <p className="mission-current-target num">
          {reached ? `${value} dari ${target}` : `${value} dari ${target} (${progress}%)`}
        </p>
        <Meter value={progress / 100} tone={reached ? 'lime' : 'ink'} />
        {achievedControls}
        {message && <small role="status">{message}</small>}
        <div className="row mission-summary-footer">
          <span className="label">Tenggat {deadline}</span>
          {onView && (
            <button type="button" className="link" onClick={onView}>
              Lihat misi
            </button>
          )}
        </div>
      </section>
    )

  return (
    <section className="card primary-mission-card">
      <div className="row">
        <div className="row">
          <span className="badge">Lintasan: {trackLabel[mission.track]}</span>
          {reached && <span className="badge badge-pos">Tercapai</span>}
        </div>
        <span className="label">Tenggat {deadline}</span>
      </div>
      <h2 className="card-title">{mission.objective}</h2>
      <p className="mission-current-target num">
        {reached ? `${value} dari ${target}` : `${value} dari ${target} (${progress}%)`}
      </p>
      <Meter value={progress / 100} tone={reached ? 'lime' : 'ink'} />
      {achievedControls}
      {mission.track === 'dana_darurat' && (
        <Field
          label="Tabungan saat ini (Rp)"
          hint={
            metrics?.essential
              ? `Setara ${formatMissionValue('emergency_months', mission.currentValue)} kebutuhan pokok per bulan.`
              : 'Nilai ini dipakai untuk menghitung progres dana darurat.'
          }
        >
          <div className="mission-savings-field">
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min="0"
              step="5000"
              value={assets}
              onChange={(e) => setAssets(e.target.value)}
              aria-label="Tabungan saat ini dalam rupiah"
            />
            <button type="button" className="btn secondary" disabled={saving} onClick={() => void updateSavings()}>
              {saving ? 'Menyimpan…' : 'Simpan tabungan'}
            </button>
          </div>
        </Field>
      )}
      {message && <small role="status">{message}</small>}
      {onView && (
        <button type="button" className="btn secondary" onClick={onView}>
          Lihat misi
        </button>
      )}
    </section>
  )
}
