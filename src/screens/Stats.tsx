import { useMemo, useState } from 'react'
import { addMonths, catOf, monthKey, monthLabel, pct, rp, rpShort, useStore } from '../lib'
import { monthlySeries } from '../engine'
import { CatIcon, Meter } from '../ui'

const PERIODS = [
  { n: 1, label: 'Bulan ini' },
  { n: 3, label: '3 bulan' },
  { n: 6, label: '6 bulan' },
]

// Batas atas sumbu yang bulat dan sedikit di atas nilai tertinggi.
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
      else {
        expense += t.amount
        by[t.category] = (by[t.category] ?? 0) + t.amount
      }
    }
    return { income, expense, cats: Object.entries(by).sort((a, b) => b[1] - a[1]) }
  }, [s.txs, from])

  const top = niceMax(Math.max(...series.flatMap((x) => [x.income, x.expense])))
  const budget = s.profile.budget
  const thisMonth = series[5]
  const sel = series[picked]

  return (
    <div className="screen">
      <div className="stats-head">
        <h1 className="title">Statistik</h1>
        <div className="seg" role="tablist" aria-label="Periode">
          {PERIODS.map((p) => (
            <button key={p.n} role="tab" aria-selected={n === p.n} className={n === p.n ? 'on' : ''} onClick={() => setN(p.n)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="stats-grid">
        <div className="stats-main">
          <div className="card kpis">
            <div>
              <span className="label">Tersisa dari pendapatan</span>
              <b className="kpi num">{income > 0 ? pct((income - expense) / income) : '—'}</b>
              <small>{income > 0 ? `${rp(income - expense)} dari Rp ${rpShort(income)}` : 'Belum ada pendapatan tercatat'}</small>
            </div>
            <div>
              <span className="label">Anggaran bulan ini</span>
              {budget > 0 ? (
                <>
                  <b className="kpi num">{pct(thisMonth.expense / budget)}</b>
                  <small>terpakai dari Rp {rpShort(budget)}</small>
                </>
              ) : (
                <>
                  <b className="kpi dim">—</b>
                  <button className="link" onClick={() => open('budget')}>
                    Atur anggaran
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="sec-head">
            <h2 className="sec">Masuk dan keluar, 6 bulan</h2>
          </div>
          <div className="card">
            <div className="row chart-top">
              <div className="chart-read">
                <small>{monthLabel(sel.key, true)}</small>
                <b className="num">
                  {rp(sel.income)} <em>masuk</em> · {rp(sel.expense)} <em>keluar</em>
                </b>
              </div>
            </div>
            <div className="chart">
              <div className="grid" aria-hidden="true">
                {[1, 0.5, 0].map((f) => (
                  <div key={f} style={{ bottom: f * 100 + '%' }}>
                    <span>{f === 0 ? '0' : rpShort(top * f)}</span>
                  </div>
                ))}
              </div>
              <div className="cols">
                {series.map((x, i) => (
                  <button
                    key={x.key}
                    className={'col' + (picked === i ? ' on' : '')}
                    onClick={() => setPicked(i)}
                    aria-pressed={picked === i}
                    aria-label={`${monthLabel(x.key, true)}: masuk ${rp(x.income)}, keluar ${rp(x.expense)}`}
                  >
                    <div className="bars">
                      <i className="bar in" style={{ height: (x.income / top) * 100 + '%' }} />
                      <i className="bar out" style={{ height: (x.expense / top) * 100 + '%' }} />
                    </div>
                    <span>{monthLabel(x.key)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="legend">
              <span>
                <i className="lg in" /> Masuk
              </span>
              <span>
                <i className="lg out" /> Keluar
              </span>
            </div>
          </div>
        </div>

        <div className="stats-cats">
          <div className="sec-head">
            <h2 className="sec">Pengeluaran per kategori</h2>
            {expense > 0 && <span className="num total">{rp(expense)}</span>}
          </div>
          <div className="card list">
            {cats.length ? (
              cats.map(([id, amt]) => (
                <div key={id} className="cat">
                  <span className="tx-ico">
                    <CatIcon id={id} />
                  </span>
                  <div className="cat-main">
                    <div className="row">
                      <b>{catOf(id).label}</b>
                      <span className="num">
                        {rp(amt)} <em>{pct(amt / expense)}</em>
                      </span>
                    </div>
                    <Meter value={amt / cats[0][1]} tone={catOf(id).essential ? 'grey' : 'lime'} />
                  </div>
                </div>
              ))
            ) : (
              <div className="empty">
                <p>Belum ada pengeluaran pada periode ini.</p>
              </div>
            )}
          </div>
          {cats.length > 0 && (
            <div className="legend out-card">
              <span>
                <i className="lg grey" /> Kebutuhan pokok
              </span>
              <span>
                <i className="lg in" /> Non-pokok
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
