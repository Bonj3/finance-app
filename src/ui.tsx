import { ReactNode, useEffect, useId, useRef, useState } from 'react'
import {
  Briefcase,
  Bus,
  CircleDashed,
  CreditCard,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  LucideIcon,
  Receipt,
  ShoppingBag,
  Store,
  Utensils,
  X,
} from 'lucide-react'
import { Tx, catOf, parseYmd, rp } from './lib'

const ICONS: Record<string, LucideIcon> = {
  makan: Utensils,
  tinggal: Home,
  transport: Bus,
  tagihan: Receipt,
  kesehatan: HeartPulse,
  pendidikan: GraduationCap,
  cicilan: CreditCard,
  hiburan: Gamepad2,
  belanja: ShoppingBag,
  gaji: Briefcase,
  freelance: Laptop,
  usaha: Store,
  kiriman: Gift,
}
export function CatIcon({ id, size = 18 }: { id: string; size?: number }) {
  const I = ICONS[id] ?? CircleDashed
  return <I size={size} strokeWidth={1.7} />
}

/** Tanda Ascent memakai aset public/icon.png. */
export function Mark({ size = 22 }: { size?: number }) {
  const height = Math.round(size * 1.3)
  return (
    <img
      src="/icon.png?v=2"
      alt=""
      aria-hidden="true"
      className="brand-mark"
      style={{ height, width: 'auto' }}
    />
  )
}

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) {
      const first = dialog.querySelector<HTMLElement>(FOCUSABLE)
      ;(first ?? dialog).focus()
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !dialog) return
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      )
      if (!items.length) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus()
    }
  }, [onClose])

  return (
    <div className="overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button className="sheet-close" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function MoneyInput({
  value,
  onChange,
  big,
  autoFocus,
}: {
  value: number
  onChange: (n: number) => void
  big?: boolean
  autoFocus?: boolean
}) {
  return (
    <div className={'input money' + (big ? ' money-big' : '')}>
      <span>Rp</span>
      <input
        inputMode="numeric"
        autoFocus={autoFocus}
        placeholder="0"
        value={value ? value.toLocaleString('id-ID') : ''}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || 0)}
      />
    </div>
  )
}

/** `htmlFor`: kontrol di dalamnya punya tombol lain; `group`: isinya sekumpulan tombol pilihan. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  group,
  inline,
  children,
}: {
  label: string
  hint?: string
  error?: string
  htmlFor?: string
  group?: boolean
  inline?: boolean
  children: ReactNode
}) {
  const cls = 'field' + (error ? ' has-error' : '') + (inline ? ' field-with-action' : '')
  const foot = error ? (
    <span className="field-error" role="alert">
      {error}
    </span>
  ) : (
    hint && <span className="field-hint">{hint}</span>
  )
  if (group)
    return (
      <div className={cls} role="group" aria-label={label}>
        <span className="field-label">{label}</span>
        <div className="field-control">{children}</div>
        {foot}
      </div>
    )
  if (htmlFor)
    return (
      <div className={cls}>
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
        <div className="field-control">{children}</div>
        {foot}
      </div>
    )
  return (
    <label className={cls}>
      <span className="field-label">{label}</span>
      <div className="field-control">{children}</div>
      {foot}
    </label>
  )
}

const shortDay = (s: string) => parseYmd(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export function TxRow({ t, onDelete }: { t: Tx; onDelete?: () => void }) {
  return (
    <div className="tx">
      <span className="tx-ico">
        <CatIcon id={t.category} />
      </span>
      <div className="tx-main">
        <b>{t.note || catOf(t.category).label}</b>
        <small>
          {catOf(t.category).label} · {shortDay(t.date)}
        </small>
      </div>
      <div className={'tx-amt num' + (t.type === 'income' ? ' in' : '')}>
        {t.type === 'income' ? '+' : '−'}
        {rp(t.amount)}
      </div>
      {onDelete && (
        <button className="tx-del" aria-label={`Hapus ${t.note || catOf(t.category).label}`} onClick={onDelete}>
          <X size={16} />
        </button>
      )}
    </div>
  )
}

/** Angka berhitung naik ke nilai tujuan; langsung tampil bila pengguna meminta gerak dikurangi. */
export function useCountUp(target: number, ms = 700) {
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [v, setV] = useState(() => (still() ? target : 0))
  const shown = useRef(v)
  useEffect(() => {
    if (still()) {
      shown.current = target
      setV(target)
      return
    }
    const start = shown.current
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms)
      shown.current = Math.round(start + (target - start) * (1 - (1 - p) ** 3))
      setV(shown.current)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

export function Facts({ items }: { items: [label: string, value: string][] }) {
  if (!items.length) return null
  return (
    <dl className="facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="num">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Meter({ value, tone = 'lime' }: { value: number; tone?: 'lime' | 'ink' | 'warn' | 'grey' }) {
  return (
    <div className="meter">
      <i className={tone} style={{ width: Math.max(0, Math.min(1, value)) * 100 + '%' }} />
    </div>
  )
}

/** Elemen khas Ascent: pendapatan dibagi jadi pokok, non-pokok, dan sisa. */
export function SplitBar({ income, essential, nonEssential }: { income: number; essential: number; nonEssential: number }) {
  const spent = essential + nonEssential
  const left = income - spent
  const scale = Math.max(income, spent, 1)
  const w = (n: number) => (Math.max(0, n) / scale) * 100 + '%'
  const rows: [string, string, number][] = [
    ['ess', 'Kebutuhan', essential],
    ['non', 'Keinginan', nonEssential],
    [left >= 0 ? 'left' : 'over', left >= 0 ? 'Sisa' : 'Kurang', Math.abs(left)],
  ]
  return (
    <div className="split">
      <div className="split-bar" role="img" aria-label={`Kebutuhan ${rp(essential)}, keinginan ${rp(nonEssential)}, ${left >= 0 ? 'sisa' : 'kurang'} ${rp(Math.abs(left))}`}>
        <i className="ess" style={{ width: w(essential) }} />
        <i className="non" style={{ width: w(nonEssential) }} />
        {left > 0 && <i className="left" style={{ width: w(left) }} />}
        {left < 0 && income > 0 && <b className="cap" style={{ left: w(income) }} />}
      </div>
      <dl className="split-legend">
        {rows.map(([k, label, v]) => (
          <div key={k}>
            <dt>
              <i className={k} />
              {label}
            </dt>
            <dd className="num">{rp(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
