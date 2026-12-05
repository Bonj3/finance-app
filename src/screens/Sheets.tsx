import { useMemo, useState } from 'react'
import { EXPENSE_CATS, INCOME_CATS, TxType, monthLabel, monthKey, rp, useStore, ymd } from '../lib'
import { computeMetrics, groupByMonth } from '../engine'
import { CatIcon, Field, MoneyInput, Sheet, TxRow } from '../ui'

type P = { onClose: () => void }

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
