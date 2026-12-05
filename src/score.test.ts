import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyState } from './lib'
import { SCORE_DIMENSIONS, computeScore } from './score'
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
    expect(zero.total).toBe(0)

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
    expect(htmlDefault).toContain('25%')
    expect(htmlDefault).toContain('15%')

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
})
