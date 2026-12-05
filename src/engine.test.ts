import { describe, expect, it } from 'vitest'
import { buildHypotheses, computeMetrics, detectBottlenecks, formatEmergencyMonths, jakartaDateKey, reassess } from './engine'
import { State, emptyState } from './lib'
import { demoState } from './seed'

const NOW = new Date('2026-12-15T12:00:00+07:00')
const stateWith = (income: number, expenses: Array<[string, number]>, profile: Partial<State['profile']> = {}): State => ({
  ...emptyState,
  onboarded: true,
  profile: { ...emptyState.profile, estIncome: income, estEssential: 0, ...profile },
  txs: income ? Array.from({ length: 14 }, (_, day) => [
    { id: `in-${day}`, type: 'income' as const, category: 'gaji', amount: income / 14, date: `2026-11-${String(day + 1).padStart(2, '0')}` },
    ...expenses.map(([category, amount], i) => ({ id: `out-${day}-${i}`, type: 'expense' as const, category, amount: amount / 14, date: `2026-11-${String(day + 1).padStart(2, '0')}` })),
  ]).flat() : [],
})

describe('rule engine deterministik', () => {
  it('menghitung metrik dari demoState dan state buatan (termasuk income 0)', () => {
    const demo = computeMetrics(demoState(NOW), NOW)
    expect(demo.income).toBeGreaterThan(0)
    expect(demo.expense).toBeGreaterThan(0)
    expect(demo.hasData).toBe(true)
    expect(Number.isFinite(demo.savingsRate)).toBe(true)

    const zero = computeMetrics(stateWith(0, []), NOW)
    expect(zero.income).toBe(0)
    expect(zero.cashflow).toBe(0)
    expect(zero.savingsRate).toBe(0)
    expect(zero.debtRatio).toBe(0)
    expect(zero.monthsToEF).toBe(0)
  })

  it('mengenali kelima bottleneck dan kondisi healthy', () => {
    const cases: Array<[string, State, string]> = [
      ['income 0', stateWith(0, []), 'none'],
      ['defisit', stateWith(1_000_000, [['makan', 300_000], ['hiburan', 900_000]], { assets: 1_000_000 }), 'negative_cashflow'],
      ['cicilan >30%', stateWith(1_000_000, [['makan', 300_000], ['cicilan', 400_000]], { debtPayment: 400_000, assets: 10_000_000 }), 'debt'],
      ['pengeluaran bocor', stateWith(1_000_000, [['makan', 300_000], ['hiburan', 400_000], ['belanja', 250_000]], { assets: 10_000_000 }), 'leak'],
      ['dana darurat 0', stateWith(1_000_000, [['makan', 500_000]], { assets: 0 }), 'emergency'],
      ['kebutuhan tinggi', stateWith(1_000_000, [['makan', 850_000]], { assets: 0 }), 'income_ceiling'],
      ['healthy', stateWith(2_000_000, [['makan', 500_000], ['hiburan', 100_000]], { assets: 5_000_000 }), 'healthy'],
    ]
    for (const [label, state, expected] of cases) {
      const result = detectBottlenecks(computeMetrics(state, NOW))
      if (expected === 'none') expect(result, label).toEqual([])
      else expect(result.map((x) => x.id), label).toContain(expected)
    }
  })

  it('memakai baseline bulanan, bukan mengekstrapolasi transaksi parsial bulan ini', () => {
    const noTransactions = { ...stateWith(0, []), profile: { ...emptyState.profile, estIncome: 2_000_000, estEssential: 600_000, assets: 3_000_000 } }
    const emptyMetrics = computeMetrics(noTransactions, NOW)
    expect(emptyMetrics.basisLevel).toBe(0)
    expect(emptyMetrics.basisMonths).toBe(0)
    expect(emptyMetrics.emergencyMonths).toBe(5)

    const partial = { ...noTransactions, txs: [
      { id: 'today-in', type: 'income' as const, category: 'gaji', amount: 100_000, date: '2026-12-15' },
      { id: 'today-out', type: 'expense' as const, category: 'makan', amount: 62_000, date: '2026-12-15' },
    ] }
    const first = computeMetrics(partial, NOW)
    expect(first.basisLevel).toBe(1)
    expect(first.emergencyMonths).toBe(5)
    const more = { ...partial, txs: [...partial.txs,
      { id: 'today-in-2', type: 'income' as const, category: 'gaji', amount: 400_000, date: '2026-12-15' },
      { id: 'today-out-2', type: 'expense' as const, category: 'hiburan', amount: 150_000, date: '2026-12-15' },
    ] }
    expect(computeMetrics(more, NOW).emergencyMonths).toBe(first.emergencyMonths)
    expect(computeMetrics(more, NOW).savingsRate).toBe(first.savingsRate)
  })

  it('memakai bulan selesai dengan minimal 14 hari, mengabaikan bulan di bawah ambang, dan menerapkan max baseline', () => {
    const profile = { ...emptyState.profile, estIncome: 2_000_000, estEssential: 600_000, assets: 3_000_000 }
    const fullMonth = stateWith(1_200_000, [['makan', 400_000], ['hiburan', 100_000]], profile)
    const full = computeMetrics(fullMonth, NOW)
    expect(full.basisLevel).toBe(2)
    expect(full.basisMonths).toBe(1)
    expect(full.income).toBeCloseTo(1_200_000)
    expect(full.essential).toBeCloseTo(400_000)
    expect(full.emergencyMonths).toBeCloseTo(7.5)

    const shortMonth = { ...fullMonth, txs: fullMonth.txs.filter((t) => Number(t.date.slice(-2)) <= 13) }
    const ignored = computeMetrics(shortMonth, NOW)
    expect(ignored.basisLevel).toBe(0)
    expect(ignored.income).toBe(2_000_000)
    expect(ignored.essential).toBe(600_000)

    const withCurrentEssential = { ...fullMonth, txs: [...fullMonth.txs, { id: 'cur-ess', type: 'expense' as const, category: 'makan', amount: 900_000, date: '2026-12-15' }] }
    expect(computeMetrics(withCurrentEssential, NOW).essential).toBe(900_000)
  })

  it('menghindari NaN dan memformat dana darurat di atas 12 bulan', () => {
    const metrics = computeMetrics(stateWith(0, []), NOW)
    expect(Number.isNaN(metrics.income)).toBe(false)
    expect(Number.isNaN(metrics.savingsRate)).toBe(false)
    expect(Number.isNaN(metrics.debtRatio)).toBe(false)
    expect(formatEmergencyMonths(12)).toBe('12 bulan')
    expect(formatEmergencyMonths(12.1)).toBe('lebih dari 12 bulan')
    expect(jakartaDateKey(new Date('2026-11-30T18:00:00.000Z'))).toBe('2026-12-01')
  })

  it('membangun hipotesis dari metrik dan bottleneck utama', () => {
    const state = demoState(NOW)
    const metrics = computeMetrics(state, NOW)
    const primary = detectBottlenecks(metrics)[0]
    const hyps = buildHypotheses(state, metrics, primary)
    expect(hyps.length).toBeGreaterThan(0)
    expect(hyps.every((h) => h.confidence >= 5 && h.confidence <= 95)).toBe(true)
    expect(buildHypotheses(state, metrics)).toEqual([])
  })

  it('hanya memasukkan hipotesis kebiasaan untuk akun berumur ≥7 hari dengan transaksi', () => {
    const mature = demoState(NOW)
    const metrics = computeMetrics(mature, NOW)
    const primary = detectBottlenecks(metrics)[0]
    const hasHabit = (state: State) => buildHypotheses(state, computeMetrics(state, NOW), primary, NOW).some((h) => h.id === 'habit')
    expect(hasHabit({ ...mature, accountCreatedAt: new Date(NOW.getTime() - 6 * 86_400_000).toISOString() })).toBe(false)
    expect(hasHabit({ ...mature, accountCreatedAt: new Date(NOW.getTime() - 7 * 86_400_000).toISOString() })).toBe(true)
    expect(hasHabit({ ...mature, txs: [] })).toBe(false)
  })

  it('reassess menggeser evidence eksperimen selesai dan menjaga input tetap', () => {
    const state = demoState(NOW)
    state.evidence = { skill: 5, access: 0 }
    state.week = { start: '2026-12-14', missions: [
      { id: 'a', hypId: 'skill', kind: 'experiment', title: 'A', detail: 'A', done: true, result: 'support' },
      { id: 'b', hypId: 'access', kind: 'experiment', title: 'B', detail: 'B', done: true, result: 'against' },
      { id: 'c', hypId: 'time', kind: 'build', title: 'C', detail: 'C', done: true, result: 'support' },
    ] }
    const next = reassess(state)
    expect(next.evidence).toEqual({ skill: 17, access: -18 })
    expect(next.week).toBeNull()
    expect(next.history).toHaveLength(state.history.length + 1)
    expect(state.evidence.skill).toBe(5)
    expect(reassess({ ...state, week: null })).toBeTruthy()
  })
})
