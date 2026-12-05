import type { Bottleneck, BottleneckId, Metrics } from './engine'
import { pct, rp } from './lib'
import { TRACK_LIMIT as PLAN_TRACK_LIMIT } from './plans'

export type MissionMetric = 'emergency_months' | 'debt_ratio' | 'cashflow' | 'savings_rate' | 'experiments_done' | 'monthly_income' | 'non_essential_share'
export type MissionTrack = 'dana_darurat' | 'naikkan_penghasilan' | 'rem_pengeluaran'
export const TRACK_LIMIT = PLAN_TRACK_LIMIT
export const MISSION_TRACKS: readonly { id: MissionTrack; title: string; description: string }[] = [
  { id: 'dana_darurat', title: 'Dana darurat', description: 'Kumpulkan tabungan setara kebutuhan pokok untuk beberapa bulan.' },
  { id: 'naikkan_penghasilan', title: 'Naikkan penghasilan', description: 'Uji cara menambah pendapatan lewat skill, kanal, dan waktu yang tersedia.' },
  { id: 'rem_pengeluaran', title: 'Rem pengeluaran', description: 'Batasi kategori non-pokok terbesar dan ukur perubahannya dari catatan.' },
]
export interface MainMission {
  bottleneckId: BottleneckId
  track: MissionTrack
  objective: string
  metricKey: MissionMetric
  startValue: number
  currentValue: number
  targetValue: number
  deadlineMonths: number
  deadlineWeeks?: number
  deadlineDate: string
  progress: number
  status: 'active' | 'done' | 'replaced'
}

const dateAfter = (now: Date, months: number, weeks = 0) => {
  const d = new Date(now)
  d.setMonth(d.getMonth() + months)
  d.setDate(d.getDate() + weeks * 7)
  return d.toISOString().slice(0, 10)
}

export function metricValue(key: MissionMetric, m: Metrics, experimentsDone = 0): number {
  if (key === 'emergency_months') return m.emergencyMonths
  if (key === 'debt_ratio') return m.debtRatio
  if (key === 'cashflow') return m.cashflow
  if (key === 'savings_rate') return m.savingsRate
  if (key === 'monthly_income') return m.income
  if (key === 'non_essential_share') return m.expense > 0 ? m.nonEssential / m.expense : 0
  return experimentsDone
}

export function recommendedTrackForBottleneck(id: BottleneckId): MissionTrack {
  if (id === 'income_ceiling') return 'naikkan_penghasilan'
  if (id === 'leak' || id === 'negative_cashflow') return 'rem_pengeluaran'
  return 'dana_darurat'
}

export function trackMetric(track: MissionTrack): MissionMetric | 'monthly_income' | 'non_essential_share' {
  if (track === 'naikkan_penghasilan') return 'monthly_income'
  if (track === 'rem_pengeluaran') return 'non_essential_share'
  return 'emergency_months'
}

export function trackMetricValue(track: MissionTrack, m: Metrics): number {
  if (track === 'naikkan_penghasilan') return m.income
  if (track === 'rem_pengeluaran') return m.expense > 0 ? m.nonEssential / m.expense : 0
  return m.emergencyMonths
}

export function formatMissionValue(metric: MissionMetric, value: number): string {
  if (metric === 'emergency_months') return `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bulan`
  if (metric === 'monthly_income') return rp(value)
  if (metric === 'non_essential_share' || metric === 'debt_ratio' || metric === 'savings_rate') return pct(value)
  if (metric === 'cashflow') return rp(value)
  return `${Math.round(value).toLocaleString('id-ID')} eksperimen`
}

export function formatMissionChange(metric: MissionMetric, start: number, current: number): string {
  const delta = current - start
  const sign = delta >= 0 ? '+' : '−'
  const abs = Math.abs(delta)
  if (metric === 'emergency_months') return `${sign}${abs.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bulan`
  if (metric === 'monthly_income' || metric === 'cashflow') return `${sign}${rp(abs)}`
  if (metric === 'non_essential_share' || metric === 'debt_ratio' || metric === 'savings_rate') return `${sign}${Math.round(abs * 100)} poin persentase`
  return `${sign}${Math.round(abs).toLocaleString('id-ID')} eksperimen`
}

export function progressToward(start: number, current: number, target: number): number {
  if (start === target) return current >= target ? 100 : 0
  return Math.max(0, Math.min(100, Math.round(((current - start) / (target - start)) * 100)))
}

export function createMainMission(bottleneck: Bottleneck, metrics: Metrics, now = new Date(), experimentsDone = 0, track = recommendedTrackForBottleneck(bottleneck.id)): MainMission & { track: MissionTrack; trackNote?: string } {
  const emergencyTarget = bottleneck.id === 'healthy' ? 3 : 2
  const monthsToEmergencyTarget = Math.max(1, Math.min(6, Number.isFinite(metrics.monthsToEF) ? Math.ceil(metrics.monthsToEF) : 6))
  const startValue = track === 'dana_darurat'
    ? metrics.emergencyMonths
    : track === 'naikkan_penghasilan'
      ? metrics.income
      : metrics.expense > 0 ? metrics.nonEssential / metrics.expense : 0
  const targetValue = track === 'dana_darurat'
    ? emergencyTarget
    : track === 'naikkan_penghasilan'
      ? startValue + Math.max(50_000, Math.ceil(startValue * 0.1 / 5_000) * 5_000)
      : Math.max(0, startValue - 0.1)
  const months = track === 'dana_darurat' ? (bottleneck.id === 'debt' ? 3 : monthsToEmergencyTarget) : track === 'naikkan_penghasilan' ? 0 : 2
  const weeks = track === 'naikkan_penghasilan' ? 4 : undefined
  const objective = track === 'dana_darurat'
    ? (bottleneck.id === 'healthy' ? 'Jaga dana darurat hingga 3 bulan kebutuhan pokok' : 'Bangun dana darurat hingga 2 bulan kebutuhan pokok')
    : track === 'naikkan_penghasilan'
      ? 'Naikkan pendapatan bulanan baseline 10%'
      : 'Kurangi porsi pengeluaran non-pokok 10 poin persentase'
  const key = track === 'dana_darurat' ? 'emergency_months' : track === 'naikkan_penghasilan' ? 'monthly_income' : 'non_essential_share'
  return {
    bottleneckId: bottleneck.id, track, objective, metricKey: key, startValue, currentValue: startValue, targetValue,
    deadlineMonths: months, deadlineWeeks: weeks, deadlineDate: dateAfter(now, months, weeks),
    progress: progressToward(startValue, startValue, targetValue), status: 'active',
    ...(bottleneck.id === 'debt' && track === 'dana_darurat' ? { trackNote: 'Lintasan ini membangun tabungan; rasio cicilan tetap dipantau terpisah.' } : {}),
  }
}

export function updateMissionProgress(mission: MainMission, currentValue: number): MainMission {
  return { ...mission, currentValue, progress: progressToward(mission.startValue, currentValue, mission.targetValue) }
}

export function isMissionComplete(mission: MainMission, currentValue: number): boolean {
  return mission.startValue <= mission.targetValue ? currentValue >= mission.targetValue : currentValue <= mission.targetValue
}

export function isPrimaryMissionReached(mission: Pick<MainMission, 'startValue' | 'targetValue'>, currentValue: number): boolean {
  return mission.startValue <= mission.targetValue ? currentValue >= mission.targetValue : currentValue <= mission.targetValue
}

export function nextMissionStatus(mission: Pick<MainMission, 'bottleneckId' | 'startValue' | 'targetValue'>, currentValue: number, nextBottleneckId?: BottleneckId): 'active' | 'done' | 'replaced' {
  if (isPrimaryMissionReached(mission, currentValue)) return 'done'
  if (nextBottleneckId && nextBottleneckId !== mission.bottleneckId) return 'replaced'
  return 'active'
}
