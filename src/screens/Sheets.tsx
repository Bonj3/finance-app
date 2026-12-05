import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { EXPENSE_CATS, INCOME_CATS, TxType, monthLabel, monthKey, rp, useStore, ymd } from '../lib'
import { computeMetrics, groupByMonth } from '../engine'
import { CatIcon, Field, MoneyInput, Sheet, TxRow } from '../ui'
import { MENTOR_STATUS_LABEL, PLAN_LABEL, PLAN_LIMITS, PLAN_PRICE_IDR, diagnosisQuotaLabel, isPaidPlan, type PaidPlanId, type PlanId } from '../plans'

type P = { onClose: () => void }

type SubscriptionView = {
  plan: PlanId
  quotas: {
    diagnosisUsed: number
    diagnosisLimit: number | null
    diagnosisLabel: string
    tracksActive: number
    tracksLimit: number
  }
}

export function AddTxSheet({ onClose }: P) {
  const { s, addTx } = useStore()
  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState(0)
  const [category, setCategory] = useState('makan')
  const [date, setDate] = useState(ymd(new Date()))
  const [note, setNote] = useState('')
  const cats = type === 'expense' ? EXPENSE_CATS : INCOME_CATS
  const monthTxs = groupByMonth(s.txs).get(monthKey(new Date())) ?? []
  const amountRecordedThisMonth = monthTxs.reduce((sum, tx) => sum + tx.amount, 0)

  const switchType = (t: TxType) => {
    setType(t)
    setCategory(t === 'expense' ? 'makan' : 'gaji')
  }
  const save = () => {
    void addTx({ type, amount, category, date, note: note.trim() || undefined })
    onClose()
  }

  return (
    <Sheet title="Catat transaksi" onClose={onClose}>
      <div className="seg">
        <button className={type === 'expense' ? 'on' : ''} aria-pressed={type === 'expense'} onClick={() => switchType('expense')}>
          Pengeluaran
        </button>
        <button className={type === 'income' ? 'on' : ''} aria-pressed={type === 'income'} onClick={() => switchType('income')}>
          Pendapatan
        </button>
      </div>
      <MoneyInput big autoFocus value={amount} onChange={setAmount} />
      <p className="tx-month-recorded">Bulan ini sudah tercatat {rp(amountRecordedThisMonth)}</p>
      <div className="cat-grid">
        {cats.map((c) => (
          <button key={c.id} className={'cat-btn' + (category === c.id ? ' on' : '')} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
            <CatIcon id={c.id} />
            <span>{c.label}</span>
          </button>
        ))}
      </div>
      <div className="two">
        <Field label="Tanggal">
          <input className="input" type="date" value={date} max={ymd(new Date())} onChange={(e) => setDate(e.target.value || ymd(new Date()))} />
        </Field>
        <Field label="Catatan (opsional)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={40} />
        </Field>
      </div>
      <button className="btn primary block" disabled={amount <= 0} onClick={save}>
        Simpan
      </button>
    </Sheet>
  )
}

export function BudgetSheet({ onClose }: P) {
  const { s, saveProfile } = useStore()
  const m = useMemo(() => computeMetrics(s), [s])
  const max = Math.max(5_000_000, Math.ceil((m.income * 1.5) / 500_000) * 500_000)
  const [v, setV] = useState(s.profile.budget || Math.round(m.expense / 50_000) * 50_000)
  const save = (budget: number) => {
    void saveProfile({ budget }, { immediate: true })
    onClose()
  }
  return (
    <Sheet title="Anggaran bulanan" onClose={onClose}>
      <div className="budget">
        <span className="label">Batas pengeluaran per bulan</span>
        <div className="budget-amt num">{rp(v)}</div>
        <input className="range" type="range" min={0} max={max} step={50_000} value={Math.min(v, max)} onChange={(e) => setV(+e.target.value)} aria-label="Anggaran bulanan" />
        <div className="row range-ends num">
          <span>Rp 0</span>
          <span>{rp(max)}</span>
        </div>
      </div>
      {m.essential > 0 && (
        <p className={'hint-box' + (v > 0 && v < m.essential ? ' warn' : '')}>
          Kebutuhan pokokmu sekitar {rp(m.essential)} per bulan{v > 0 && v < m.essential ? '. Anggaran di bawah angka ini sulit dipenuhi.' : '.'}
        </p>
      )}
      <div className="two">
        <button className="btn secondary" onClick={() => save(0)} disabled={!s.profile.budget}>
          Hapus anggaran
        </button>
        <button className="btn primary" onClick={() => save(v)}>
          Simpan
        </button>
      </div>
    </Sheet>
  )
}

export function TxListSheet({ onClose }: P) {
  const { s, deleteTx } = useStore()
  const groups = useMemo(() => {
    const out: [string, typeof s.txs][] = []
    for (const t of [...s.txs].sort((a, b) => b.date.localeCompare(a.date))) {
      const k = t.date.slice(0, 7)
      if (out[out.length - 1]?.[0] !== k) out.push([k, []])
      out[out.length - 1][1].push(t)
    }
    return out
  }, [s.txs])
  return (
    <Sheet title={`Semua transaksi (${s.txs.length})`} onClose={onClose}>
      {groups.length === 0 && <p>Belum ada transaksi.</p>}
      {groups.map(([k, list]) => (
        <section key={k}>
          <h3 className="group-head">{monthLabel(k, true)}</h3>
          <div className="list">
            {list.map((t) => (
              <TxRow key={t.id} t={t} onDelete={() => void deleteTx(t.id)} />
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  )
}

export function PlusSheet({ onClose }: P) {
  const { s, reloadState } = useStore()
  const [sub, setSub] = useState<SubscriptionView | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const loadSub = async () => {
    try {
      const res = await fetch('/api/subscription', { credentials: 'include' })
      if (!res.ok) return
      const body = (await res.json()) as SubscriptionView
      setSub(body)
    } catch {
      // Abaikan jika gagal memuat ringkasan tambahan; pakai state lokal.
    }
  }

  useEffect(() => {
    void loadSub()
  }, [])

  const currentPlan = sub?.plan ?? s.profile.plan
  const limits = PLAN_LIMITS[currentPlan]
  const quotaText = sub?.quotas.diagnosisLabel ?? diagnosisQuotaLabel(s.diagnosisUsed ?? 0, limits.diagnosisPerMonth)

  const activate = async (plan: PaidPlanId) => {
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/subscription', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      })
      if (!res.ok) throw new Error('failed')
      await reloadState()
      onClose()
    } catch {
      setErr('Gagal memperbarui langganan uji. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/subscription', { method: 'DELETE', credentials: 'include' })
      if (!res.ok) throw new Error('failed')
      await reloadState()
      onClose()
    } catch {
      setErr('Gagal membatalkan langganan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const plans: { id: PaidPlanId; perks: string[] }[] = [
    {
      id: 'plus',
      perks: [
        'Diagnosis penuh tidak terbatas',
        'Semua hipotesis akar masalah & Pendamping AI',
        `Hingga ${PLAN_LIMITS.plus.tracks} lintasan misi aktif`,
        'Misi mingguan dan reassessment mingguan',
      ],
    },
    {
      id: 'pro',
      perks: [
        'Semua fitur Ascent Plus',
        'Laporan bulanan & simulasi "bagaimana jika"',
        `Sesi mentor (${MENTOR_STATUS_LABEL})`,
      ],
    },
  ]

  return (
    <Sheet title={`Paket Ascent (${PLAN_LABEL[currentPlan]})`} onClose={onClose}>
      <p className="hint-box">
        Status saat ini: <b>Ascent {PLAN_LABEL[currentPlan]}</b> · {quotaText}
        {sub ? ` · ${sub.quotas.tracksActive} dari ${sub.quotas.tracksLimit} lintasan aktif` : ''}.
      </p>
      {plans.map((p) => (
        <section key={p.id} className="card form">
          <div className="price">
            <b>Ascent {PLAN_LABEL[p.id]}</b> — <b className="num">{rp(PLAN_PRICE_IDR[p.id])}</b> <span>/bulan</span>
          </div>
          <ul className="perks">
            {p.perks.map((x) => (
              <li key={x}>
                <Check size={16} strokeWidth={2.6} /> {x}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={currentPlan === p.id ? 'btn secondary block' : 'btn primary block'}
            disabled={busy || currentPlan === p.id}
            onClick={() => void activate(p.id)}
          >
            {currentPlan === p.id ? `Paket ${PLAN_LABEL[p.id]} aktif` : `Aktifkan ${PLAN_LABEL[p.id]} (mode uji)`}
          </button>
        </section>
      ))}
      <p className="hint-box">Harga merupakan asumsi uji di localhost. Tidak ada pembayaran nyata.</p>
      {err && <p className="field-error" role="alert">{err}</p>}
      {isPaidPlan(currentPlan) && (
        <button type="button" className="btn secondary block" disabled={busy} onClick={() => void cancel()}>
          Batalkan langganan (kembali ke Gratis)
        </button>
      )}
    </Sheet>
  )
}
