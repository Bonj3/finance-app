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
