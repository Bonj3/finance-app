// Kalkulasi skor deterministik Ascent (6 dimensi, 0..100).
// File ini menjadi satu-satunya sumber kebenaran untuk bobot, rumus, dan perhitungan skor.
import { BottleneckId, Metrics, computeMetrics } from './engine'
import { State, pct, rp } from './lib'
import { BOTTLENECK_COPY } from './bottleneck-copy'

export type DimensionId = 'cashflow' | 'liquidity' | 'debt' | 'wealth' | 'resilience' | 'earning'

export interface ScoreDimensionMeta {
  id: DimensionId
  label: string
  weight: number // 0..1, jumlah seluruh bobot = 1
  summary: string
  formula: string
  colorVar: string
}

export const SCORE_DIMENSIONS: readonly ScoreDimensionMeta[] = [
  {
    id: 'cashflow',
    label: 'Arus kas',
    weight: 0.2,
    summary: 'Mengukur seberapa besar porsi pendapatan yang tersisa setelah seluruh pengeluaran bulanan.',
    formula: '30 + (rasio tabungan × 350), dibulatkan dan dibatasi 0–100.',
    colorVar: '--c-cashflow',
  },
  {
    id: 'liquidity',
    label: 'Likuiditas',
    weight: 0.2,
    summary: 'Mengukur berapa bulan kebutuhan pokok bisa ditutup oleh tabungan/aset likuid saat ini.',
    formula: '(bulan dana darurat ÷ 3) × 100, dibulatkan dan dibatasi 0–100.',
    colorVar: '--c-liquidity',
  },
  {
    id: 'debt',
    label: 'Beban utang',
    weight: 0.15,
    summary: 'Mengukur tekanan cicilan bulanan terhadap total pendapatan bulanan.',
    formula: '100 − (rasio cicilan × 200), dibulatkan dan dibatasi 0–100.',
    colorVar: '--c-debt',
  },
  {
    id: 'wealth',
    label: 'Kekayaan bersih',
    weight: 0.1,
    summary: 'Membandingkan selisih tabungan dikurangi sisa utang terhadap 6 bulan pendapatan.',
    formula: '50 + (kekayaan bersih ÷ (pendapatan × 6)) × 50; bila pendapatan 0 maka 50.',
    colorVar: '--c-wealth',
  },
  {
    id: 'resilience',
    label: 'Ketahanan',
    weight: 0.15,
    summary: 'Menggabungkan ketahanan dana darurat, keragaman sumber pendapatan, dan ruang setelah kebutuhan pokok.',
    formula: '0,5 × likuiditas + 0,25 × skor sumber pendapatan (1→30, 2→65, ≥3→100) + 0,25 × skor porsi pokok (≤50%→100, ≥90%→0).',
    colorVar: '--c-resilience',
  },
  {
    id: 'earning',
    label: 'Penghasilan',
    weight: 0.2,
    summary: 'Mengukur permintaan pasar atas skill, waktu luang produktif, dan jumlah sumber pendapatan.',
    formula: '0,6 × permintaan skill (low 25, mid 55, high 85, unknown 45) + 0,2 × (min(jam luang, 10) ÷ 10 × 100) + 0,2 × skor sumber pendapatan.',
    colorVar: '--c-earning',
  },
] as const

export const SCORE_WEIGHTS: Record<DimensionId, number> = SCORE_DIMENSIONS.reduce(
  (acc, d) => {
    acc[d.id] = d.weight
    return acc
  },
  {} as Record<DimensionId, number>
)

/** Pemetaan bottleneck utama -> dimensi skor terkait (tidak mengganti aturan detectBottlenecks). */
export const BOTTLENECK_DIMENSION: Partial<Record<BottleneckId, DimensionId>> = {
  ...Object.fromEntries(Object.entries(BOTTLENECK_COPY).map(([id, copy]) => [id, copy.dimensionId])),
} as Partial<Record<BottleneckId, DimensionId>>

export interface ScoreBreakdownMetrics {
  income: number
  expense: number
  essential: number
  nonEssential: number
  cashflow: number
  savingsRate: number
  debtPayment: number
  debtRatio: number
  emergencyMonths: number
  netWorth: number
  maxSurplus: number
  monthsToEF: number | null
  incomeSources: number
  recordDays30: number
}

export interface ScoreBreakdown extends Record<DimensionId, number> {
  metrics: ScoreBreakdownMetrics
}

export interface ScoreSnapshot {
  id: string
  snapDate: string // YYYY-MM-DD
  score: number
  bottleneckId: BottleneckId | null
  income: number
  expense: number
  cashflow: number
  netWorth: number
  emergencyMonths: number
  basis: 0 | 1 | 2 | 3
  basisMonths: number
  breakdown: ScoreBreakdown
  recordedAt: string
}

export interface ScoreResult {
  total: number
  breakdown: Record<DimensionId, number>
  metrics: Metrics
}

const DEMAND_SCORE: Record<State['profile']['skillDemand'], number> = {
  low: 25,
  mid: 55,
  high: 85,
  unknown: 45,
}

const clampRound = (n: number) => {
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(100, Math.round(n)))
}

export function incomeSourcesScore(sources: number): number {
  if (sources >= 3) return 100
  if (sources === 2) return 65
  return 30
}

export function essentialShareScore(income: number, essential: number): number {
  if (income <= 0) return essential > 0 ? 0 : 100
  const share = essential / income
  if (share <= 0.5) return 100
  if (share >= 0.9) return 0
  return ((0.9 - share) / 0.4) * 100
}

export function computeScore(s: State, precomputed?: Metrics, now = new Date()): ScoreResult {
  const m = precomputed ?? computeMetrics(s, now)

  const cashflow = clampRound(30 + m.savingsRate * 350)
  const liquidity = clampRound((m.emergencyMonths / 3) * 100)
  const debt = clampRound(100 - m.debtRatio * 200)
  const wealth = clampRound(m.income > 0 ? 50 + (m.netWorth / (m.income * 6)) * 50 : 50)

  const srcScore = incomeSourcesScore(m.incomeSources)
  const essScore = essentialShareScore(m.income, m.essential)
  const resilience = clampRound(0.5 * liquidity + 0.25 * srcScore + 0.25 * essScore)

  const demandScore = DEMAND_SCORE[s.profile.skillDemand] ?? 45
  const timeScore = (Math.min(Math.max(0, s.profile.hoursPerWeek), 10) / 10) * 100
  const earning = clampRound(0.6 * demandScore + 0.2 * timeScore + 0.2 * srcScore)

  const breakdown: Record<DimensionId, number> = {
    cashflow,
    liquidity,
    debt,
    wealth,
    resilience,
    earning,
  }

  const total = clampRound(
    SCORE_DIMENSIONS.reduce((sum, d) => sum + breakdown[d.id] * d.weight, 0)
  )

  return { total, breakdown, metrics: m }
}

export function toBreakdownJson(res: ScoreResult): ScoreBreakdown {
  const m = res.metrics
  return {
    ...res.breakdown,
    metrics: {
      income: Math.round(m.income),
      expense: Math.round(m.expense),
      essential: Math.round(m.essential),
      nonEssential: Math.round(m.nonEssential),
      cashflow: Math.round(m.cashflow),
      savingsRate: m.savingsRate,
      debtPayment: Math.round(m.debtPayment),
      debtRatio: m.debtRatio,
      emergencyMonths: Math.round(m.emergencyMonths * 100) / 100,
      netWorth: Math.round(m.netWorth),
      maxSurplus: Math.round(m.maxSurplus),
      monthsToEF: Number.isFinite(m.monthsToEF) ? Math.round(m.monthsToEF * 10) / 10 : null,
      incomeSources: m.incomeSources,
      recordDays30: m.recordDays30,
    },
  }
}

export interface ScoreDeltaItem {
  id: DimensionId
  label: string
  prev: number
  cur: number
  delta: number
  cause: string
}

function metricCause(id: DimensionId, prev: ScoreBreakdownMetrics, cur: ScoreBreakdownMetrics): string {
  const fmtMonths = (x: number) => `${x.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bln`
  switch (id) {
    case 'cashflow':
      return `Rasio tabungan ${pct(prev.savingsRate)} → ${pct(cur.savingsRate)}`
    case 'liquidity':
      return `Dana darurat ${fmtMonths(prev.emergencyMonths)} → ${fmtMonths(cur.emergencyMonths)}`
    case 'debt':
      return `Rasio cicilan ${pct(prev.debtRatio)} → ${pct(cur.debtRatio)}`
    case 'wealth':
      return `Kekayaan bersih ${rp(prev.netWorth)} → ${rp(cur.netWorth)}`
    case 'resilience': {
      const pShare = prev.income > 0 ? prev.essential / prev.income : 0
      const cShare = cur.income > 0 ? cur.essential / cur.income : 0
      return `Porsi kebutuhan pokok ${pct(pShare)} → ${pct(cShare)}`
    }
    case 'earning':
      return `Sumber pendapatan ${prev.incomeSources} → ${cur.incomeSources} · pemasukan ${rp(cur.income)}`
  }
}

/** Membandingkan dua snapshot secara deterministik untuk menjelaskan perubahan skor. */
export function explainScoreChange(prev: ScoreSnapshot, cur: ScoreSnapshot): {
  deltaTotal: number
  changes: ScoreDeltaItem[]
} {
  const deltaTotal = Math.round(cur.score - prev.score)
  const changes: ScoreDeltaItem[] = []

  for (const d of SCORE_DIMENSIONS) {
    const pVal = Math.round(prev.breakdown[d.id] ?? 0)
    const cVal = Math.round(cur.breakdown[d.id] ?? 0)
    const delta = cVal - pVal
    if (delta !== 0) {
      changes.push({
        id: d.id,
        label: d.label,
        prev: pVal,
        cur: cVal,
        delta,
        cause: metricCause(d.id, prev.breakdown.metrics, cur.breakdown.metrics),
      })
    }
  }

  changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  return { deltaTotal, changes }
}
