import { useMemo } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { Mission, parseYmd, useStore } from '../lib'
import { computeMetrics, detectBottlenecks } from '../engine'
import { currentHypotheses } from '../ai'
import { Meter } from '../ui'

const RESULTS: { id: NonNullable<Mission['result']>; label: string }[] = [
  { id: 'support', label: 'Mendukung' },
  { id: 'against', label: 'Tidak mendukung' },
  { id: 'unclear', label: 'Belum jelas' },
]
const weekLabel = (start: string) => parseYmd(start).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })

export default function MissionsScreen() {
  const { s, patchMission, closeWeek, open, go } = useStore()
  const m = useMemo(() => computeMetrics(s), [s])
  const hyps = useMemo(() => currentHypotheses(s, m, detectBottlenecks(m)[0]).hyps, [s, m])
  const plus = s.profile.plan === 'plus'

  const patch = (id: string, p: { done?: boolean; result?: Mission['result'] | null }) => void patchMission(id, p)

  if (!plus)
    return (
      <div className="screen">
        <h1 className="title">Misi</h1>
        <div className="card empty tall">
          <h2 className="card-title">Misi mingguan ada di Ascent Plus</h2>
          <p>Maksimal tiga aksi kecil tiap minggu untuk menguji hipotesis, lalu diagnosis diperbarui dari hasilnya.</p>
          <button className="btn primary" onClick={() => open('plus')}>
            Lihat Ascent Plus
          </button>
        </div>
      </div>
    )

  if (!hyps.length)
    return (
      <div className="screen">
        <h1 className="title">Misi</h1>
        <div className="card empty tall">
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
      <h1 className="title">Misi minggu ini</h1>
      <p className="sub">{s.week ? `Minggu ${weekLabel(s.week.start)}` : 'Menyusun misi…'}</p>

      <div className="missions-grid">
        <div className="missions-primary" aria-hidden="true" />

        <div className="missions-list">
          {list.map((x) => {
            const h = hyps.find((y) => y.id === x.hypId)
            return (
              <article key={x.id} className={'card mission' + (x.done ? ' done' : '')}>
                <button className="check" aria-label={`${x.done ? 'Batalkan' : 'Tandai selesai'}: ${x.title}`} aria-pressed={x.done} onClick={() => patch(x.id, { done: !x.done, result: undefined })}>
                  {x.done && <Check size={16} strokeWidth={3} />}
                </button>
                <div className="mission-body">
                  <span className="kind">{x.kind === 'experiment' ? 'Eksperimen' : 'Pembangunan'}</span>
                  <h3 className="card-title flat">{x.title}</h3>
                  <p>{x.detail}</p>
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
            className="btn primary block"
            disabled={done === 0 || pending}
            onClick={async () => {
              const ok = await closeWeek()
              if (ok) go('diagnosis')
            }}
          >
            <RefreshCw size={16} /> Tutup minggu dan perbarui diagnosis
          </button>
          <p className="fine">
            {pending
              ? 'Isi dulu hasil eksperimen yang sudah selesai.'
              : done === 0
                ? 'Selesaikan minimal satu misi untuk menutup minggu.'
                : 'Hasil eksperimen menggeser tingkat keyakinan hipotesis, lalu misi baru disusun.'}
          </p>
        </div>

        <div className="missions-side">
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
                    <dt>Minggu {weekLabel(w.start)}</dt>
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
