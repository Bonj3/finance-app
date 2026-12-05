import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyState } from './lib'
import { SCORE_DIMENSIONS, computeScore, incomeSourcesScore, essentialShareScore } from './score'
import { demoState } from './seed'

afterEach(() => {
  vi.resetModules()
  vi.doUnmock('./score')
})

describe('computeScore & /cara-kerja single source of truth', () => {
  it('jumlah bobot SCORE_DIMENSIONS sama dengan 1', () => {
    const sum = SCORE_DIMENSIONS.reduce((acc, d) => acc + d.weight, 0)
    expect(sum).toBeCloseTo(1, 6)
    expect(SCORE_DIMENSIONS).toHaveLength(6)
  })

  it('menghitung skor 0..100 secara deterministik untuk demoState, income 0, dan nominal besar', () => {
    const ref = new Date('2026-12-05T00:00:00+07:00')
    const demo = computeScore(demoState(ref), undefined, ref)
    expect(demo.total).toBeGreaterThanOrEqual(0)
    expect(demo.total).toBeLessThanOrEqual(100)
    for (const d of SCORE_DIMENSIONS) {
      expect(demo.breakdown[d.id]).toBeGreaterThanOrEqual(0)
      expect(demo.breakdown[d.id]).toBeLessThanOrEqual(100)
    }

    const zero = computeScore(emptyState, undefined, ref)
    // 30×.20 + 0×.20 + 100×.15 + 50×.10 + 33×.15 + 43×.20 = 39.55 → 40.
    expect(zero.total).toBe(40)
    expect(Object.values(zero.breakdown).every(Number.isFinite)).toBe(true)

    const huge = computeScore(
      {
        ...emptyState,
        onboarded: true,
        profile: {
          ...emptyState.profile,
          estIncome: 999_999_999_999,
          estEssential: 400_000_000_000,
          assets: 999_999_999_999,
        },
      },
      undefined,
      ref
    )
    expect(Number.isFinite(huge.total)).toBe(true)
    expect(huge.total).toBeGreaterThan(50)
    expect(huge.total).toBeLessThanOrEqual(100)
  })

  it('tabel bobot di /cara-kerja berubah otomatis saat konstanta di score.ts diubah', async () => {
    // 1. Render awal memakai bobot asli src/score.ts
    const { default: HowItWorksDefault } = await import('./screens/HowItWorks')
    const htmlDefault = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(HowItWorksDefault))
    )
    for (const dim of SCORE_DIMENSIONS) expect(htmlDefault).toContain(`${Math.round(dim.weight * 100)}%`)

    // 2. Ubah konstanta bobot di score.ts lewat mock modul & pastikan tabel langsung berubah
    vi.resetModules()
    const customWeights: Record<string, number> = {
      cashflow: 0.37,
      liquidity: 0.23,
      debt: 0.13,
      wealth: 0.07,
      resilience: 0.12,
      earning: 0.08,
    }
    vi.doMock('./score', async () => {
      const actual = await vi.importActual<typeof import('./score')>('./score')
      return {
        ...actual,
        SCORE_DIMENSIONS: actual.SCORE_DIMENSIONS.map((d) => ({
          ...d,
          weight: customWeights[d.id] ?? d.weight,
        })),
      }
    })

    const { default: HowItWorksUpdated } = await import('./screens/HowItWorks')
    const htmlUpdated = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(HowItWorksUpdated))
    )
    expect(htmlUpdated).toContain('37%')
    expect(htmlUpdated).toContain('23%')
    expect(htmlUpdated).toContain('13%')
    expect(htmlUpdated).toContain('7%')
    expect(htmlUpdated).toContain('12%')
    expect(htmlUpdated).toContain('8%')
    expect(htmlUpdated).toContain('100%')
  })

  it('menangani batas tiap dimensi dan skor sumber/porsi kebutuhan', () => {
    expect(incomeSourcesScore(0)).toBe(30)
    expect(incomeSourcesScore(2)).toBe(65)
    expect(incomeSourcesScore(3)).toBe(100)
    expect(essentialShareScore(100, 100)).toBe(0)
    expect(essentialShareScore(100, 70)).toBeCloseTo(50)
    expect(essentialShareScore(100, 50)).toBe(100)

    const makeState = (patch: Partial<typeof emptyState.profile>) => ({
      ...emptyState,
      onboarded: true,
      profile: { ...emptyState.profile, ...patch },
    })
    const calc = (profile: Partial<typeof emptyState.profile>, metrics: Partial<Parameters<typeof computeScore>[1]>) =>
      computeScore(makeState(profile), { ...({} as NonNullable<Parameters<typeof computeScore>[1]>), ...metrics })
    const base = { income: 1000, expense: 500, essential: 500, nonEssential: 0, cashflow: 500, savingsRate: 0.5,
      debtPayment: 0, debtRatio: 0, emergencyMonths: 1.5, netWorth: 3000, maxSurplus: 0, monthsToEF: 0, incomeSources: 2, recordDays30: 0 }
    const middle = calc({ skillDemand: 'mid', hoursPerWeek: 5 }, base).breakdown
    expect(middle.cashflow).toBe(100)
    expect(middle.liquidity).toBe(50)
    expect(middle.debt).toBe(100)
    expect(middle.wealth).toBe(75)
    expect(middle.resilience).toBe(66)
    expect(middle.earning).toBe(56)

    const max = calc({ skillDemand: 'high', hoursPerWeek: 12 }, { ...base, savingsRate: 1, emergencyMonths: 3, debtRatio: 1, netWorth: 12000, incomeSources: 3, essential: 500 }).breakdown
    expect(max.cashflow).toBe(100)
    expect(max.liquidity).toBe(100)
    expect(max.debt).toBe(0)
    expect(max.wealth).toBe(100)
    expect(max.resilience).toBe(100)
    expect(max.earning).toBe(91)
    const min = calc({ skillDemand: 'low', hoursPerWeek: 0 }, { ...base, savingsRate: -1, emergencyMonths: 0, debtRatio: 1, netWorth: -100000, income: 1000, incomeSources: 1, essential: 900 }).breakdown
    expect(min.cashflow).toBe(0)
    expect(min.liquidity).toBe(0)
    expect(min.debt).toBe(0)
    expect(min.wealth).toBe(0)
  })
})
