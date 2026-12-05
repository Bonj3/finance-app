export type PlanId = 'free' | 'plus' | 'pro'
export type PaidPlanId = 'plus' | 'pro'

export const PLAN_IDS = ['free', 'plus', 'pro'] as const
export const PAID_PLAN_IDS = ['plus', 'pro'] as const

/** Harga uji kewirausahaan di localhost, bukan data pasar dan bukan tagihan nyata. */
export const PLAN_PRICE_IDR = { plus: 25_000, pro: 59_000 } as const

export const PLAN_LABEL: Record<PlanId, string> = {
  free: 'Gratis',
  plus: 'Plus',
  pro: 'Pro',
}

export interface PlanLimits {
  diagnosisPerMonth: number | null
  tracks: number
  ai: boolean
  weeklyMissions: boolean
  weeklyReassess: boolean
  monthlyReport: boolean
  whatIf: boolean
  mentor: false | 'soon'
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: {
    diagnosisPerMonth: 1,
    tracks: 1,
    ai: false,
    weeklyMissions: false,
    weeklyReassess: false,
    monthlyReport: false,
    whatIf: false,
    mentor: false,
  },
  plus: {
    diagnosisPerMonth: null,
    tracks: 3,
    ai: true,
    weeklyMissions: true,
    weeklyReassess: true,
    monthlyReport: false,
    whatIf: false,
    mentor: false,
  },
  pro: {
    diagnosisPerMonth: null,
    tracks: 3,
    ai: true,
    weeklyMissions: true,
    weeklyReassess: true,
    monthlyReport: true,
    whatIf: true,
    mentor: 'soon',
  },
}

export const TRACK_LIMIT = { free: 1, plus: 3, pro: 3 } as const
export const MENTOR_STATUS_LABEL = 'Segera hadir'
export const TEST_MODE_LABEL = 'Mode uji — tanpa transaksi nyata'

export interface PlanSpec {
  id: PlanId
  name: string
  priceIdr: number
  tagline: string
  features: { label: string; badge?: string }[]
}

export const PLAN_SPECS: readonly PlanSpec[] = [
  {
    id: 'free',
    name: 'Gratis',
    priceIdr: 0,
    tagline: 'Untuk mulai mencatat arus kas dan mencoba diagnosis dasar.',
    features: [
      { label: 'Pencatatan transaksi dan metrik dasar' },
      { label: '1 diagnosis penuh per bulan' },
      { label: '1 lintasan misi aktif' },
      { label: '1 dugaan penyebab teratas' },
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    priceIdr: PLAN_PRICE_IDR.plus,
    tagline: 'Untuk menjalankan eksperimen mingguan dan diagnosis penuh tanpa batas.',
    features: [
      { label: 'Diagnosis penuh tidak terbatas setiap bulan' },
      { label: 'Semua dugaan penyebab dan Pendamping AI' },
      { label: `Hingga ${PLAN_LIMITS.plus.tracks} lintasan misi aktif` },
      { label: 'Misi mingguan dan reassessment otomatis' },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceIdr: PLAN_PRICE_IDR.pro,
    tagline: 'Semua fitur Plus ditambah perangkat refleksi lanjutan.',
    features: [
      { label: 'Semua fitur Ascent Plus' },
      { label: 'Laporan bulanan terstruktur', badge: MENTOR_STATUS_LABEL },
      { label: 'Simulasi "bagaimana jika"', badge: MENTOR_STATUS_LABEL },
      { label: 'Sesi mentor 1-on-1', badge: MENTOR_STATUS_LABEL },
    ],
  },
]

export interface PlanComparisonRow {
  feature: string
  free: string
  plus: string
  pro: string
  proSoon?: boolean
}

export const PLAN_COMPARISON: readonly PlanComparisonRow[] = [
  { feature: 'Pencatatan transaksi & skor 6 dimensi', free: 'Ya', plus: 'Ya', pro: 'Ya' },
  { feature: 'Diagnosis penuh per bulan', free: '1x / bulan', plus: 'Tak terbatas', pro: 'Tak terbatas' },
  { feature: 'Lintasan misi aktif', free: '1 lintasan', plus: 'Hingga 3 lintasan', pro: 'Hingga 3 lintasan' },
  { feature: 'Dugaan akar masalah', free: '1 teratas', plus: 'Semua dugaan', pro: 'Semua dugaan' },
  { feature: 'Pendamping AI (interpretasi agregat)', free: '—', plus: 'Ya', pro: 'Ya' },
  { feature: 'Misi mingguan & reassessment', free: '—', plus: 'Ya', pro: 'Ya' },
  { feature: 'Laporan bulanan', free: '—', plus: '—', pro: MENTOR_STATUS_LABEL, proSoon: true },
  { feature: 'Simulasi "bagaimana jika"', free: '—', plus: '—', pro: MENTOR_STATUS_LABEL, proSoon: true },
  { feature: 'Sesi mentor', free: '—', plus: '—', pro: MENTOR_STATUS_LABEL, proSoon: true },
]

export function isPlanId(value: string): value is PlanId {
  return value === 'free' || value === 'plus' || value === 'pro'
}

export function isPaidPlan(plan: string): plan is PaidPlanId {
  return plan === 'plus' || plan === 'pro'
}

export function planLimits(plan: string): PlanLimits {
  return plan === 'plus' || plan === 'pro' ? PLAN_LIMITS[plan] : PLAN_LIMITS.free
}

export function diagnosisQuotaLabel(used: number, limit: number | null): string {
  if (limit == null) return 'Diagnosis penuh tidak terbatas bulan ini'
  return `${used.toLocaleString('id-ID')} dari ${limit.toLocaleString('id-ID')} diagnosis bulan ini terpakai`
}
