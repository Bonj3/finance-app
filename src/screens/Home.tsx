import { useMemo } from 'react'
import { Check, ChevronRight, Lock, Nfc, Plus } from 'lucide-react'
import { monthKey, monthLabel, rp, useStore } from '../lib'
import { computeMetrics, detectBottlenecks, groupByMonth, isEssential } from '../engine'
import { Mark, Meter, SplitBar, TxRow, useCountUp } from '../ui'

export default function HomeScreen() {
  const { s, open, go } = useStore()
  const cur = monthKey(new Date())
  const m = useMemo(() => computeMetrics(s), [s])
  const main = useMemo(() => detectBottlenecks(m)[0], [m])
  const month = useMemo(() => {
    let income = 0
    let essential = 0
    let nonEssential = 0
    for (const t of groupByMonth(s.txs).get(cur) ?? [])
      if (t.type === 'income') income += t.amount
      else if (isEssential(t.category)) essential += t.amount
      else nonEssential += t.amount
    return { income, essential, nonEssential, expense: essential + nonEssential }
  }, [s.txs, cur])
  const recent = useMemo(() => [...s.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5), [s.txs])
  const plus = s.profile.plan === 'plus'
  const missions = s.week?.missions ?? []
  const done = missions.filter((x) => x.done).length
  const budget = s.profile.budget
  const hasMonth = month.income > 0 || month.expense > 0
  const cashflow = useCountUp(month.income - month.expense)

  return (
    <div className="screen">
      <header className="shell">
        <div className="brand">
          <Mark />
          <span>Ascent</span>
        </div>
        <button className="account" onClick={() => go('profile')} aria-label={`Profil ${s.profile.name}`}>
          <span>{s.profile.name || 'Profil'}</span>
          <i>{(s.profile.name.trim()[0] || '?').toUpperCase()}</i>
        </button>
      </header>

      <h1 className="title">{monthLabel(cur, true)}</h1>

      <div className="home-grid">
        <div className="home-score" aria-hidden="true" />

        <div className="home-spend">
          <section className="paycard">
            <div className="row">
              <span className="paycard-brand">
                <Mark size={18} /> Ascent
              </span>
              <Nfc size={22} strokeWidth={1.6} aria-hidden="true" />
            </div>
            <i className="paycard-chip" aria-hidden="true" />
            <div>
              <span className="label">{month.income - month.expense < 0 ? 'Minus bulan ini' : 'Sisa uang bulan ini'}</span>
              <div className="hero-amt num">{rp(cashflow)}</div>
            </div>
            <div className="row paycard-foot">
              <span>{s.profile.name || 'Pengguna Ascent'}</span>
              <span className="num">
                {cur.slice(5)}/{cur.slice(2, 4)}
              </span>
            </div>
          </section>

          {hasMonth ? (
            <div className="card slim">
              <div className="row">
                <span className="label">Uangmu dipakai untuk apa</span>
                <em className="num">masuk {rp(month.income)}</em>
              </div>
              <SplitBar income={month.income} essential={month.essential} nonEssential={month.nonEssential} />
            </div>
          ) : (
            <p className="fine left">Belum ada catatan bulan ini. Ketuk tombol + di bawah untuk mulai.</p>
          )}

          <button className="card slim tap" onClick={() => open('budget')} aria-label={budget > 0 ? 'Ubah batas belanja' : 'Atur batas belanja'}>
            <div className="row">
              <span className="label">Batas belanja bulan ini</span>
              {budget > 0 ? (
                <span className="num">
                  <b>{month.expense > budget ? `Lewat ${rp(month.expense - budget)}` : `Sisa ${rp(budget - month.expense)}`}</b> <em>dari {rp(budget)}</em>
                </span>
              ) : (
                <span className="link">
                  Atur <ChevronRight size={16} />
                </span>
              )}
            </div>
            {budget > 0 && <Meter value={month.expense / budget} tone={month.expense > budget ? 'warn' : 'ink'} />}
          </button>
        </div>

        <button className="card tap home-bottleneck" onClick={() => go('diagnosis')}>
          <div className="row">
            <span className="label">Yang paling menahan keuanganmu</span>
            <ChevronRight size={18} />
          </div>
          <h2 className="card-title">{main ? main.headline : 'Belum ada data'}</h2>
          <p>{main ? main.plain : 'Catat uang masuk dan keluarmu dulu, nanti Ascent bantu cari masalahnya.'}</p>
          {main && <span className="link more">Lihat penjelasannya</span>}
        </button>

        <section className="card home-mission">
          <div className="row">
            <h2 className="card-title flat">Misi minggu ini</h2>
            {plus ? (
              <button className="link" onClick={() => go('missions')}>
                {missions.length ? `${done} dari ${missions.length} selesai` : 'Buka'}
                <ChevronRight size={16} />
              </button>
            ) : (
              <span className="badge">
                <Lock size={12} strokeWidth={2.5} /> Plus
              </span>
            )}
          </div>
          {plus && missions.length > 0 ? (
            <ul className="mini">
              {missions.map((x) => (
                <li key={x.id} className={x.done ? 'done' : ''}>
                  <i>{x.done && <Check size={12} strokeWidth={3.5} />}</i>
                  {x.title}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {plus
                ? 'Misi muncul setelah catatanmu cukup untuk dianalisis.'
                : 'Tiga langkah kecil tiap minggu untuk cari tahu kenapa uangmu belum bertambah.'}
            </p>
          )}
          {!plus && (
            <button className="btn quiet block cta" onClick={() => open('plus')}>
              Buka dengan Ascent Plus
            </button>
          )}
        </section>

        <div className="home-notes">
          <div className="sec-head">
            <h2 className="sec">Catatan terakhir</h2>
            {recent.length > 0 && (
              <button className="link" onClick={() => open('txs')}>
                Lihat semua <ChevronRight size={16} />
              </button>
            )}
          </div>
          <div className="card list">
            {recent.length ? (
              recent.map((t) => <TxRow key={t.id} t={t} />)
            ) : (
              <div className="empty">
                <p>Belum ada catatan uang masuk atau keluar.</p>
                <button className="btn primary" onClick={() => open('add')}>
                  <Plus size={16} /> Catat yang pertama
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
