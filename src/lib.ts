import { createContext, useContext } from 'react'
import type { Hypothesis } from './engine'
import type { ScoreSnapshot } from './score'
import type { MissionMetric, MissionTrack } from './mission'
import type { Report } from './validator'

export type TxType = 'income' | 'expense'
export interface Tx {
  id: string
  type: TxType
  amount: number
  category: string
  date: string // YYYY-MM-DD
  note?: string
}

export type Demand = 'low' | 'mid' | 'high' | 'unknown'
export interface Profile {
  name: string
  skill: string
  skillDemand: Demand
  hoursPerWeek: number
  assets: number
  debts: number
  debtPayment: number
  estIncome: number
  estEssential: number
  budget: number
  plan: 'free' | 'plus' | 'pro'
  aiConsent: boolean // izin mengirim ringkasan data ke penyedia AI
}

export type HypId = 'skill' | 'access' | 'time' | 'habit' | 'leak' | 'debt'
export interface Mission {
  id: string
  hypId: HypId
  kind: 'build' | 'experiment'
  title: string
  detail: string
  done: boolean
  result?: 'support' | 'against' | 'unclear'
  actionMetric?: MissionMetric
  plannedAmount?: number | null
  actualAmount?: number | null
}
export interface Week {
  start: string
  missions: Mission[]
}
export interface PrimaryMission {
  id: string
  bottleneckId: string
  track: MissionTrack
  objective: string
  metricKey: MissionMetric
  startValue: number
  currentValue: number
  targetValue: number
  deadline: string
  progress: number
  status: 'active' | 'achieved' | 'done' | 'replaced'
  achievedAt?: string | null
}

/** Hasil analisis AI terakhir yang sudah melewati validator. `sig` menandai data yang dipakai saat itu. */
export interface AiResult {
  sig: string
  at: string
  model: string
  note: string
  hyps: Hypothesis[]
  report: Report
}

export interface SubscriptionRecord {
  id: string
  plan: 'plus' | 'pro'
  status: 'active' | 'cancelled'
  priceIdr: number
  mode: string
  startedAt: string
  renewsAt: string | null
  cancelledAt: string | null
}

export interface State {
  onboarded: boolean
  accountCreatedAt?: string | null
  profile: Profile
  txs: Tx[]
  week: Week | null
  history: Week[]
  evidence: Partial<Record<HypId, number>>
  ai: AiResult | null
  scores?: ScoreSnapshot[]
  primaryMission?: PrimaryMission | null
  diagnosisUsed?: number
  subscriptions?: SubscriptionRecord[]
}

export const emptyState: State = {
  onboarded: false,
  profile: {
    name: '',
    skill: '',
    skillDemand: 'unknown',
    hoursPerWeek: 5,
    assets: 0,
    debts: 0,
    debtPayment: 0,
    estIncome: 0,
    estEssential: 0,
    budget: 0,
    plan: 'free',
    aiConsent: false,
  },
  txs: [],
  week: null,
  history: [],
  evidence: {},
  ai: null,
  scores: [],
}

export interface Cat {
  id: string
  label: string
  essential?: boolean
}
export const EXPENSE_CATS: Cat[] = [
  { id: 'makan', label: 'Makan', essential: true },
  { id: 'tinggal', label: 'Tempat tinggal', essential: true },
  { id: 'transport', label: 'Transportasi', essential: true },
  { id: 'tagihan', label: 'Tagihan', essential: true },
  { id: 'kesehatan', label: 'Kesehatan', essential: true },
  { id: 'pendidikan', label: 'Pendidikan', essential: true },
  { id: 'cicilan', label: 'Cicilan', essential: true },
  { id: 'hiburan', label: 'Hiburan' },
  { id: 'belanja', label: 'Belanja' },
  { id: 'lain', label: 'Lainnya' },
]
export const INCOME_CATS: Cat[] = [
  { id: 'gaji', label: 'Gaji' },
  { id: 'freelance', label: 'Freelance' },
  { id: 'usaha', label: 'Usaha' },
  { id: 'kiriman', label: 'Kiriman' },
  { id: 'lain_in', label: 'Lainnya' },
]
export const catOf = (id: string): Cat =>
  [...EXPENSE_CATS, ...INCOME_CATS].find((c) => c.id === id) ?? { id, label: id }

// ---------- format ----------
export const rp = (n: number) =>
  (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID')

export const rpShort = (n: number) => {
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= 1e6) return sign + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'
  if (a >= 1e3) return sign + Math.round(a / 1e3) + ' rb'
  return sign + Math.round(a)
}
export const pct = (x: number) => Math.round(x * 100) + '%'

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const monthKey = (d: Date) => ymd(d).slice(0, 7)
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d || 1)
}
export const formatIdDate = (s: string) => parseYmd(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
export const formatIdDateRange = (start: string, end: string) => {
  const a = parseYmd(start), b = parseYmd(end)
  const dayMonth = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  const year = b.toLocaleDateString('id-ID', { year: 'numeric' })
  return `${dayMonth(a)} – ${dayMonth(b)} ${year}`
}
export const monthLabel = (key: string, long = false) =>
  parseYmd(key + '-01').toLocaleDateString('id-ID', long ? { month: 'long', year: 'numeric' } : { month: 'short' })
export const dayLabel = (s: string) =>
  parseYmd(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
export const mondayOf = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return ymd(x)
}
export const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)

export interface Store {
  s: State
  open: (sheet: SheetName) => void
  go: (tab: Tab) => void
  email: string
  logout: () => Promise<void> | void
  removeAccount: () => Promise<void> | void
  syncError: string | null
  clearSyncError: () => void
  reloadState: () => Promise<void>
  saveProfile: (patch: Partial<Profile>, opts?: { onboarded?: boolean; immediate?: boolean }) => Promise<boolean>
  addTx: (tx: Omit<Tx, 'id'>) => Promise<boolean>
  updateTx: (tx: Tx) => Promise<boolean>
  deleteTx: (id: string) => Promise<boolean>
  patchMission: (id: string, patch: { done?: boolean; result?: Mission['result'] | null; actualAmount?: number }) => Promise<void>
  closeWeek: () => Promise<boolean>
  saveAiResult: (ai: AiResult) => Promise<boolean>
  revokeAi: () => Promise<void>
  resetDemo: () => Promise<void>
}
export type Tab = 'home' | 'stats' | 'diagnosis' | 'missions' | 'profile' | 'privacy'
export type SheetName = 'add' | 'budget' | 'txs' | null
export const StoreCtx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(StoreCtx)
