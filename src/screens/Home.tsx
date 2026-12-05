import { useMemo } from 'react'
import { Check, ChevronRight, Lock, Plus } from 'lucide-react'
import { monthKey, monthLabel, rp, useStore } from '../lib'
import { computeMetrics, detectBottlenecks, groupByMonth, jakartaDateKey, jakartaDayOfMonth } from '../engine'
import { Mark, Meter, TxRow } from '../ui'
import { SCORE_DIMENSIONS, explainScoreChange } from '../score'
import PrimaryMissionCard from '../components/PrimaryMissionCard'
import { BOTTLENECK_COPY } from '../bottleneck-copy'
import { dataBasis, dataBasisLabel } from '../data-basis'
import DataBasisBadge from '../components/DataBasisBadge'
import { PaywallCard } from '../components/PaywallCard'
import { planLimits } from '../plans'

export default function HomeScreen() {
  const { s, open, go } = useStore()
  const now = new Date()
  const cur = jakartaDateKey(now).slice(0, 7)
  const m = useMemo(() => computeMetrics(s), [s])
  const main = useMemo(() => detectBottlenecks(m)[0], [m])
  const month = useMemo(() => {
    let income = 0, expense = 0
    for (const t of groupByMonth(s.txs).get(cur) ?? []) if (t.type === 'income') income += t.amount; else expense += t.amount
    return { income, expense }
  }, [s.txs, cur])
  const recent = useMemo(() => [...s.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5), [s.txs])
  const hasWeeklyMissions = planLimits(s.profile.plan).weeklyMissions
  const missions = s.week?.missions ?? []
  const done = missions.filter((x) => x.done).length
  const scores = s.scores ?? []
  const latest = scores.at(-1), previous = scores.at(-2)
  const change = previous && latest ? explainScoreChange(previous, latest) : null
  const basis = dataBasis(s)
  const copy = main ? BOTTLENECK_COPY[main.id] : undefined
  const dimension = copy && SCORE_DIMENSIONS.find((d) => d.id === copy.dimensionId)

  return <div className="screen">
    <header className="page-head home-page-head">
      <div className="page-head-main"><h1 className="title">Beranda</h1><p className="page-sub">{monthLabel(cur, true)}</p></div>
      <div className="page-actions"><button className="account" onClick={() => go('profile')} aria-label={`Profil ${s.profile.name}`}><span>{s.profile.name || 'Profil'}</span><i>{(s.profile.name.trim()[0] || '?').toUpperCase()}</i></button></div>
    </header>

    <div className="grid-12 home-grid">
      <section className="home-score-group span-7">
        <div className="card home-score" aria-label="Skor kekuatan keuangan">
          {!s.onboarded ? <p>Lengkapi datamu dulu untuk melihat skor</p> : <>
            <div className="row"><span className="label">Skor kekuatan keuangan</span><strong className="num score-number">{latest?.score ?? '—'}<small>/100</small></strong></div>
            {m.hasData && <DataBasisBadge basis={basis} />}
            <p className="fine left">Skor membantu refleksi, bukan nasihat keuangan resmi.</p>
            <p>{previous && latest ? `Perubahan ${change!.deltaTotal >= 0 ? '+' : ''}${change!.deltaTotal} poin sejak snapshot sebelumnya` : latest ? 'Perubahan muncul setelah ada data hari berikutnya' : 'Skor akan muncul setelah data tersimpan.'}</p>
            <details className="score-disclosure">
              <summary>Mengapa skor saya berubah?</summary>
              <div id="score-change-content" className="score-change-content">{change?.changes.length ? change.changes.map((c) => <p key={c.id}>{c.label}: {c.prev} → {c.cur} ({c.delta > 0 ? '+' : ''}{c.delta}). {c.cause}</p>) : latest && previous ? <p>Belum ada perubahan dimensi.</p> : <p>Perubahan muncul setelah ada data hari berikutnya</p>}</div>
            </details>
          </>}
        </div>
        {s.primaryMission && <PrimaryMissionCard mission={s.primaryMission} metrics={m} onView={() => go('missions')} summary />}
        {s.onboarded && <div className="home-dimensions" aria-label="Enam dimensi skor">{SCORE_DIMENSIONS.map((d) => <div key={d.id} className={'card pub-dim-box' + (copy?.dimensionId === d.id ? ' related' : '')}><div className="row"><span>{d.label}{copy?.dimensionId === d.id && <small className="dimension-related">Hambatan terkait · {dimension?.label}</small>}</span><b>{latest?.breakdown[d.id] ?? 0}</b></div><div className="meter"><i style={{ width: `${latest?.breakdown[d.id] ?? 0}%`, background: `var(${d.colorVar})` }} /></div></div>)}</div>}
      </section>

      <section className="card home-priority span-5" aria-label="Hambatan dan misi utama">
        <span className="label">Hambatan utama</span>
        <h2 className="card-title">{copy?.title ?? 'Belum ada hambatan yang terdeteksi'}</h2>
        <p>{copy?.dimension ?? 'Catat pemasukan dan pengeluaran agar gambaran keuanganmu makin jelas.'}</p>
        {!s.primaryMission && main && <button className="btn ghost" onClick={() => go('diagnosis')}>Lihat diagnosis <ChevronRight size={16} /></button>}
      </section>

      <section className="card home-mission span-4"><div className="row"><h2 className="card-title flat">Misi minggu ini</h2>{hasWeeklyMissions ? <button className="link" onClick={() => go('missions')}>{missions.length ? `${done} dari ${missions.length} selesai` : 'Buka'} <ChevronRight size={16} /></button> : <span className="badge"><Lock size={12} /> Plus / Pro</span>}</div>{hasWeeklyMissions && missions.length ? <ul className="mini">{missions.map((x) => <li key={x.id} className={x.done ? 'done' : ''}><i>{x.done && <Check size={12} />}</i>{x.title}</li>)}</ul> : hasWeeklyMissions ? <p>Misi muncul setelah catatanmu cukup untuk dianalisis.</p> : <PaywallCard title="Misi mingguan tersedia di Plus dan Pro" detail="Tiga langkah kecil tiap minggu untuk menguji hambatan keuanganmu." feature="weekly_missions" />}</section>

      <section className="card cashflow-summary span-4"><h2 className="card-title">Arus kas bulanan</h2>{m.hasData ? <><p className="fine left">Sama dengan angka yang dipakai skor dan Diagnosis · <DataBasisBadge basis={basis} /></p><strong className="hero-amt num">{rp(m.cashflow)}</strong><small>Rata-rata bulanan</small></> : <p className="fine left">Lengkapi profil atau catat transaksi untuk melihat arus kas.</p>}</section>

      <section className="card slim current-month-summary span-4"><h2 className="card-title">Bulan ini sejauh ini (hari ke-{jakartaDayOfMonth(now)})</h2>{month.income || month.expense ? <><p>Pendapatan terkumpul <b>{rp(month.income)}</b></p><p>Pengeluaran terkumpul <b>{rp(month.expense)}</b></p></> : <p className="fine left">Belum ada catatan bulan ini.</p>}</section>

      <section className="home-notes span-8"><div className="sec-head"><h2 className="sec">Catatan terakhir</h2>{recent.length > 0 && <button className="link" onClick={() => open('txs')}>Lihat semua <ChevronRight size={16} /></button>}</div><div className="card list">{recent.length ? recent.map((t) => <TxRow key={t.id} t={t} />) : <div className="empty"><p>Belum ada catatan uang masuk atau keluar.</p><button className="btn primary" onClick={() => open('add')}><Plus size={16} /> Catat yang pertama</button></div>}</div></section>

      <button className="card slim tap home-budget span-4" onClick={() => open('budget')} aria-label={s.profile.budget > 0 ? 'Ubah batas belanja' : 'Atur batas belanja'}><div className="row"><span className="label">Batas belanja bulan ini</span>{s.profile.budget > 0 ? <span className="num"><b>{month.expense > s.profile.budget ? `Lewat ${rp(month.expense - s.profile.budget)}` : `Sisa ${rp(s.profile.budget - month.expense)}`}</b> <em>dari {rp(s.profile.budget)}</em></span> : <span className="link">Atur <ChevronRight size={16} /></span>}</div>{s.profile.budget > 0 && <Meter value={month.expense / s.profile.budget} tone={month.expense > s.profile.budget ? 'warn' : 'ink'} />}</button>
    </div>
  </div>
}
