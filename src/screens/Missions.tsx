import { useMemo, useState } from 'react'
import { Check, RefreshCw, Target } from 'lucide-react'
import { Mission, formatIdDateRange, parseYmd, useStore, ymd } from '../lib'
import { computeMetrics, detectBottlenecks, type BottleneckId } from '../engine'
import { currentHypotheses } from '../ai'
import { Field, Meter } from '../ui'
import PrimaryMissionCard from '../components/PrimaryMissionCard'
import { PaywallCard } from '../components/PaywallCard'
import { MISSION_TRACKS, recommendedTrackForBottleneck } from '../mission'
import { planLimits } from '../plans'

const RESULTS: { id: NonNullable<Mission['result']>; label: string }[] = [
  { id: 'support', label: 'Mendukung' },
  { id: 'against', label: 'Tidak mendukung' },
  { id: 'unclear', label: 'Belum jelas' },
]
const weekEnd = (start: string) => { const date = parseYmd(start); date.setDate(date.getDate() + 6); return ymd(date) }

export default function MissionsScreen() {
  const { s, patchMission, closeWeek, open, go, reloadState } = useStore()
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [trackSaving, setTrackSaving] = useState(false)
  const [trackError, setTrackError] = useState('')
  const [trackLimitHit, setTrackLimitHit] = useState(false)
  const m = useMemo(() => computeMetrics(s), [s])
  const hyps = useMemo(() => currentHypotheses(s, m, detectBottlenecks(m)[0]).hyps, [s, m])
  const limits = planLimits(s.profile.plan)
  const hasWeeklyMissions = limits.weeklyMissions
  const recommended = s.primaryMission ? recommendedTrackForBottleneck(s.primaryMission.bottleneckId as BottleneckId) : null
  const chooseTrack = async (track: typeof MISSION_TRACKS[number]['id']) => {
    setTrackSaving(true); setTrackError(''); setTrackLimitHit(false)
    try {
      const res = await fetch('/api/primary-mission/track', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ track }) })
      if (res.status === 409) {
        setTrackLimitHit(true)
        return
      }
      if (!res.ok) throw new Error('failed')
      await reloadState()
    } catch { setTrackError('Lintasan belum tersimpan. Coba lagi.') }
    finally { setTrackSaving(false) }
  }
  const trackPicker = s.primaryMission ? <section className="mission-track-picker" aria-labelledby="mission-track-title">
    <div><h2 id="mission-track-title" className="sec">Pilih lintasan misimu</h2><p className="fine">Kamu bisa mengganti fokus kapan saja. Progres mengikuti catatan dan baseline, bukan angka yang kamu isi sendiri.</p></div>
    <div className="mission-track-grid">{MISSION_TRACKS.map((track) => <button key={track.id} type="button" className={'card mission-track-option' + (s.primaryMission?.track === track.id ? ' selected' : '')} aria-pressed={s.primaryMission?.track === track.id} disabled={trackSaving || s.primaryMission?.track === track.id} onClick={() => void chooseTrack(track.id)}>
      <span className="row"><b>{track.title}</b>{recommended === track.id && <span className="badge">Disarankan</span>}</span>
      <span>{track.description}</span>
      {track.id === 'dana_darurat' && s.primaryMission?.bottleneckId === 'debt' && <small>Catatan: lintasan ini membangun tabungan; rasio cicilan tetap dipantau terpisah.</small>}
    </button>)}</div>
    {trackLimitHit && <PaywallCard title={`Batas ${limits.tracks} lintasan aktif tercapai`} detail="Paket Gratis mendukung 1 lintasan aktif. Paket Plus dan Pro mendukung hingga 3 lintasan aktif." feature="tracks" />}
    {trackError && <p className="field-error" role="alert">{trackError}</p>}
  </section> : null

  const patch = (id: string, p: { done?: boolean; result?: Mission['result'] | null; actualAmount?: number }) => void patchMission(id, p)

  if (!hasWeeklyMissions)
    return (
      <div className="screen">
        <header className="page-head"><div className="page-head-main"><h1 className="title">Misi</h1></div></header>
        {trackPicker}
        <PaywallCard
          title="Misi mingguan tersedia di Plus dan Pro"
          detail="Maksimal tiga aksi kecil tiap minggu untuk menguji hipotesis, lalu diagnosis diperbarui dari hasilnya."
          feature="weekly_missions"
        />
      </div>
    )

  if (!hyps.length)
    return (
      <div className="screen">
        <header className="page-head"><div className="page-head-main"><h1 className="title">Misi</h1></div></header>
        {trackPicker}
        <div className="card empty tall mission-empty-card">
          <span className="mission-empty-icon" aria-hidden="true"><Target size={28} strokeWidth={1.8} /></span>
          <h2 className="card-title">Belum ada diagnosis</h2>
          <p>Misi disusun dari hipotesis. Catat transaksi dulu supaya diagnosis bisa berjalan.</p>
          <button className="btn primary" onClick={() => open('add')}>
            Catat transaksi
          </button>
        </div>
      </div>
    )

  const list = s.week?.missions ?? []
  const done = list.filter((x) => x.done).length
  const pending = list.some((x) => x.done && x.kind === 'experiment' && !x.result)

  return (
    <div className="screen">
      <header className="page-head"><div className="page-head-main"><h1 className="title">Misi minggu ini</h1><p className="page-sub">{s.week ? formatIdDateRange(s.week.start, weekEnd(s.week.start)) : 'Menyusun misi…'}</p></div></header>
      {trackPicker}

      <div className="grid-12 missions-grid">
        <div className="missions-primary span-12">
          {s.primaryMission && (
            <PrimaryMissionCard
              mission={s.primaryMission}
              metrics={m}
              onChooseTrack={() => document.getElementById('mission-track-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            />
          )}
        </div>

        <div className="missions-list span-8">
          {list.map((x) => {
            const h = hyps.find((y) => y.id === x.hypId)
            return (
              <article key={x.id} className={'card mission' + (x.done ? ' done' : '')}>
                {x.actionMetric && x.actionMetric !== 'experiments_done' ? <span className="check" aria-hidden="true">{x.done && <Check size={16} strokeWidth={3} />}</span> : <button className="check" aria-label={`${x.done ? 'Batalkan' : 'Tandai selesai'}: ${x.title}`} aria-pressed={x.done} onClick={() => patch(x.id, { done: !x.done, result: undefined })}>{x.done && <Check size={16} strokeWidth={3} />}</button>}
                <div className="mission-body">
                  <span className="kind">{x.kind === 'experiment' ? 'Eksperimen' : 'Pembangunan'}</span>
                  <h3 className="card-title flat">{x.title}</h3>
                  <p>{x.detail}</p>
                  {x.actionMetric && s.primaryMission && <small className="for">Mendukung: {s.primaryMission.objective}</small>}
                  {x.actionMetric && x.actionMetric !== 'experiments_done' && !x.done && <Field label="Nominal dampak aktual (Rp)" inline><input className="input" id={`actual-${x.id}`} inputMode="numeric" type="number" min="0" step="10000" value={amounts[x.id] ?? ''} onChange={(e) => setAmounts((v) => ({ ...v, [x.id]: e.target.value }))} /><button className="btn secondary" disabled={!amounts[x.id] || !Number.isFinite(Number(amounts[x.id])) || Number(amounts[x.id]) < 0} onClick={() => patchMission(x.id, { done: true, actualAmount: Number(amounts[x.id]) })}>Simpan hasil dan tandai selesai</button></Field>}
                  {h && <small className="for">{x.kind === 'experiment' ? 'Menguji' : 'Memperbaiki'}: {h.title.toLowerCase()}</small>}
                  {x.done && x.kind === 'experiment' && (
                    <div className="result">
                      <b>Hasilnya terhadap hipotesis?</b>
                      <div className="chips">
                        {RESULTS.map((r) => (
                          <button key={r.id} className={'chip' + (x.result === r.id ? ' on' : '')} aria-pressed={x.result === r.id} onClick={() => patch(x.id, { result: r.id })}>
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            )
          })}

          <button
            className="btn primary"
            disabled={done === 0 || pending}
            onClick={async () => {
              const ok = await closeWeek()
              if (ok) go('diagnosis')
            }}
          >
            <RefreshCw size={16} /> Reassess dan susun minggu berikutnya
          </button>
          <p className="fine">
            {pending
              ? 'Isi dulu hasil eksperimen yang sudah selesai.'
              : done === 0
                ? 'Selesaikan minimal satu misi untuk menutup minggu.'
                : 'Hasil eksperimen menggeser tingkat keyakinan hipotesis, lalu misi baru disusun.'}
          </p>
        </div>

        <div className="missions-side span-4">
          <div className="card slim">
            <div className="row">
              <span className="label">Selesai</span>
              <span className="num">
                <b>{done}</b> <em>dari {list.length}</em>
              </span>
            </div>
            <Meter value={list.length ? done / list.length : 0} />
          </div>

          {s.history.length > 0 && (
            <>
              <div className="sec-head">
                <h2 className="sec">Riwayat</h2>
              </div>
              <dl className="card list metrics">
                {[...s.history].reverse().map((w, i) => (
                  <div key={w.start + i}>
                    <dt>{formatIdDateRange(w.start, weekEnd(w.start))}</dt>
                    <dd className="num">
                      {w.missions.filter((x) => x.done).length} <em>dari {w.missions.length}</em>
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
