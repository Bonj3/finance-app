import { useMemo, useState } from 'react'
import { addMonths, catOf, monthKey, monthLabel, pct, rp, useStore } from '../lib'
import { computeMetrics, jakartaDateKey, jakartaDayOfMonth, monthlySeries } from '../engine'
import { CatIcon, Meter } from '../ui'
import { dataBasis } from '../data-basis'
import DataBasisBadge from '../components/DataBasisBadge'

const PERIODS = [
  { n: 1, label: 'Bulan ini' },
  { n: 3, label: '3 bulan' },
  { n: 6, label: '6 bulan' },
]

function niceMax(v: number) {
  if (v <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(v))
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * pow).find((x) => x >= v * 1.02) ?? 10 * pow
}

export default function StatsScreen() {
  const { s, open } = useStore()
  const [n, setN] = useState(1)
  const [picked, setPicked] = useState(5)
  const series = useMemo(() => monthlySeries(s.txs, 6), [s.txs])
  const from = monthKey(addMonths(new Date(), 1 - n))
  const { income, expense, cats } = useMemo(() => {
    let income = 0
    let expense = 0
    const by: Record<string, number> = {}
    for (const t of s.txs) {
      if (t.date.slice(0, 7) < from) continue
      if (t.type === 'income') income += t.amount
      else { expense += t.amount; by[t.category] = (by[t.category] ?? 0) + t.amount }
    }
    return { income, expense, cats: Object.entries(by).sort((a, b) => b[1] - a[1]) }
  }, [s.txs, from])
  const top = niceMax(Math.max(...series.flatMap((x) => [x.income, x.expense])))
  const hasChartData = series.some((x) => x.income > 0 || x.expense > 0)
  const budget = s.profile.budget
  const thisMonth = series[5]
  const jakartaNow = new Date()
  const currentMonthKey = jakartaDateKey(jakartaNow).slice(0, 7)
  const currentMonthDays = new Set(s.txs.filter((t) => t.date.slice(0, 7) === currentMonthKey).map((t) => t.date)).size
  const sel = series[picked]
  const scores = s.scores ?? []
  const basis = dataBasis(s)
  const hasMetrics = computeMetrics(s).hasData

  return <div className="screen">
    <header className="page-head stats-head">
      <div className="page-head-main"><h1 className="title">Statistik</h1>{hasMetrics && <DataBasisBadge basis={basis} />}</div>
      <div className="page-actions seg" role="tablist" aria-label="Periode">
        {PERIODS.map((p) => <button key={p.n} role="tab" aria-selected={n === p.n} className={n === p.n ? 'on' : ''} onClick={() => setN(p.n)}>{p.label}</button>)}
      </div>
    </header>

    <div className="grid-12 stats-grid">
      <section className="card stats-history span-8" aria-label="Riwayat skor">
        <h2 className="sec">Riwayat skor</h2>
        {scores.length < 2 ? <div className="score-history-empty"><p>Riwayat muncul setelah 2 hari data</p><p>Skor hari ini: <b>{scores.at(-1)?.score ?? '—'}</b>{scores.length ? '/100' : ''}</p></div> : <svg viewBox="0 0 600 220" role="img" aria-label="Grafik skor per snapshot" style={{ width: '100%', height: 'auto' }}><g aria-hidden="true">{[0,25,50,75,100].map((v) => <g key={v}><line x1="50" x2="550" y1={180-v*1.5} y2={180-v*1.5} stroke="var(--rule)"/><text x="38" y={184-v*1.5} textAnchor="end" fill="var(--muted)" fontSize="11">{v}</text></g>)}</g><polyline fill="none" stroke="var(--c-cashflow)" strokeWidth="4" points={scores.map((x, i) => `${50 + i * 500 / (scores.length - 1)},${180 - Math.max(0, Math.min(100, x.score)) * 1.5}`).join(' ')} />{scores.map((x, i) => { const px = 50 + i * 500 / (scores.length - 1); const py = 180 - Math.max(0, Math.min(100, x.score)) * 1.5; const dateStep = Math.max(1, Math.ceil(scores.length / 6)); return <g key={x.id}><circle cx={px} cy={py} r="5" fill="var(--c-cashflow)"/>{(i % dateStep === 0 || i === scores.length - 1) && <text x={px} y="202" textAnchor="middle" fill="var(--muted)" fontSize="10">{new Date(`${x.snapDate}T00:00:00`).toLocaleDateString('id-ID',{day:'numeric',month:'short'})}</text>}<text x={px} y={py - 9} textAnchor="middle" fill="var(--ink)" fontSize="11">{x.score}</text></g>})}</svg>}
      </section>

      <section className="card kpis stats-kpis span-4">
        <div><span className="label">Tersisa dari pendapatan</span><b className="kpi num">{income > 0 ? pct((income - expense) / income) : '—'}</b><small>{income > 0 ? `${rp(income - expense)} dari ${rp(income)}` : 'Belum ada pendapatan tercatat'}</small></div>
        <div><span className="label">Anggaran bulan ini</span>{budget > 0 ? <><b className="kpi num">{pct(thisMonth.expense / budget)}</b><small>terpakai dari {rp(budget)}</small></> : <><b className="kpi dim">—</b><button className="btn ghost" onClick={() => open('budget')}>Atur anggaran</button></>}</div>
      </section>

      <section className="card stats-month-to-date span-4">
        <h2 className="sec">Bulan ini sejauh ini (hari ke-{jakartaDayOfMonth(jakartaNow)})</h2>
        <p>Pendapatan terkumpul <b>{rp(thisMonth.income)}</b></p>
        <p>Pengeluaran terkumpul <b>{rp(thisMonth.expense)}</b></p>
        <small>{currentMonthDays} hari tercatat</small>
      </section>

      <section className="card stats-monthly span-8">
        <h2 className="sec">Masuk dan keluar, 6 bulan</h2>
        {hasChartData ? <>
          <div className="row chart-top"><div className="chart-read"><small>{monthLabel(sel.key, true)}</small><b className="num">{rp(sel.income)} <em>masuk</em> · {rp(sel.expense)} <em>keluar</em></b></div></div>
          <div className="chart">
            <div className="grid" aria-hidden="true">{[1, 0.5, 0].map((f) => <div key={f} style={{ bottom: f * 100 + '%' }}><span>{rp(Math.round(top * f))}</span></div>)}</div>
            <div className="cols">{series.map((x, i) => <button key={x.key} className={'col' + (picked === i ? ' on' : '')} onClick={() => setPicked(i)} aria-pressed={picked === i} aria-label={`${monthLabel(x.key, true)}: masuk ${rp(x.income)}, keluar ${rp(x.expense)}`}><div className="bars"><i className="bar in" style={{ height: (x.income / top) * 100 + '%' }} /><i className="bar out" style={{ height: (x.expense / top) * 100 + '%' }} /></div><span>{monthLabel(x.key)}</span></button>)}</div>
          </div>
          <div className="legend"><span><i className="lg in" /> Masuk</span><span><i className="lg out" /> Keluar</span></div>
        </> : <div className="empty chart-empty" role="status"><p>Belum ada transaksi pada periode ini.</p></div>}
      </section>

      <section className="stats-cats span-4">
        <div className="sec-head"><h2 className="sec">Pengeluaran per kategori</h2>{expense > 0 && <span className="num total">{rp(expense)}</span>}</div>
        <div className="card list">{cats.length ? cats.map(([id, amt]) => <div key={id} className="cat"><span className="tx-ico"><CatIcon id={id} /></span><div className="cat-main"><div className="row"><b>{catOf(id).label}</b><span className="num">{rp(amt)} <em>{pct(amt / expense)}</em></span></div><Meter value={amt / cats[0][1]} tone={catOf(id).essential ? 'grey' : 'lime'} /></div></div>) : <div className="empty"><p>Belum ada pengeluaran pada periode ini.</p></div>}</div>
        {cats.length > 0 && <div className="legend out-card"><span><i className="lg grey" /> Kebutuhan pokok</span><span><i className="lg in" /> Non-pokok</span></div>}
      </section>
    </div>
  </div>
}
