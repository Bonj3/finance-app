import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import HomeScreen from './screens/Home'
import { StoreCtx, emptyState, type State, type Store } from './lib'
import { demoState } from './seed'
import { canRaiseMissionTarget, createRaisedMainMission, formatMissionExceeded, nextRaisedTarget } from './mission'
import { computeMetrics } from './engine'

function makeStore(s: State): Store {
  return {
    s,
    open: () => {},
    go: () => {},
    email: 'test@ascent.test',
    logout: () => {},
    removeAccount: () => {},
    syncError: null,
    clearSyncError: () => {},
    reloadState: async () => {},
    saveProfile: async () => true,
    addTx: async () => true,
    updateTx: async () => true,
    deleteTx: async () => true,
    patchMission: async () => {},
    closeWeek: async () => true,
    saveAiResult: async () => true,
    revokeAi: async () => {},
    resetDemo: async () => {},
  }
}

describe('Sprint U1 — Beranda, Badge, dan Misi Tercapai', () => {
  it('merender Beranda dengan misi tercapai: lencana Tercapai, dua tombol, tanpa 100% dan tanpa delta membingungkan', () => {
    const base = demoState(new Date('2026-12-05T12:00:00+07:00'))
    const state: State = {
      ...base,
      profile: { ...base.profile, assets: 9_240_000, estEssential: 2_200_000 },
      scores: [
        {
          id: 'snap-1',
          snapDate: '2026-12-05',
          score: 78,
          bottleneckId: 'healthy',
          income: 5_000_000,
          expense: 2_500_000,
          cashflow: 2_500_000,
          netWorth: 9_000_000,
          emergencyMonths: 4.2,
          basis: 3,
          basisMonths: 3,
          breakdown: {
            cashflow: 80,
            liquidity: 95,
            debt: 90,
            wealth: 75,
            resilience: 80,
            earning: 70,
            metrics: computeMetrics(base),
          },
          recordedAt: '2026-12-05T12:00:00Z',
        },
      ],
      primaryMission: {
        id: 'pm-1',
        bottleneckId: 'healthy',
        track: 'dana_darurat',
        objective: 'Bangun dana darurat hingga 2 bulan kebutuhan pokok',
        metricKey: 'emergency_months',
        startValue: 0.4,
        currentValue: 4.2,
        targetValue: 2,
        deadline: '2027-03-05',
        progress: 100,
        status: 'achieved',
        achievedAt: '2026-12-05T12:00:00Z',
      },
    }

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StoreCtx.Provider value={makeStore(state)}>
          <HomeScreen />
        </StoreCtx.Provider>
      </MemoryRouter>
    )

    expect(html).toContain('badge-pos')
    expect(html).toContain('Tercapai')
    expect(html).not.toContain('(100%)')
    expect(html).toContain('Sudah melampaui target 2,2 bulan')
    expect(html).not.toContain('Perubahan sejak awal misi')
    expect(html).toContain('Naikkan target')
    expect(html).toContain('Pilih lintasan lain')
    expect(html).toContain('Lihat diagnosis')
    expect(html).toContain('Dimensi terkait:')
    expect(html).toContain('70/100')
  })

  it('mengubah judul Hambatan utama menjadi Tidak ada hambatan besar saat ini saat healthy dan misi tercapai', () => {
    const state: State = {
      ...emptyState,
      onboarded: true,
      profile: {
        ...emptyState.profile,
        estIncome: 8_000_000,
        estEssential: 2_000_000,
        assets: 10_000_000,
        skillDemand: 'high',
      },
      primaryMission: {
        id: 'pm-healthy',
        bottleneckId: 'healthy',
        track: 'dana_darurat',
        objective: 'Jaga dana darurat hingga 3 bulan kebutuhan pokok',
        metricKey: 'emergency_months',
        startValue: 3,
        currentValue: 5,
        targetValue: 3,
        deadline: '2027-03-05',
        progress: 100,
        status: 'achieved',
      },
    }

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StoreCtx.Provider value={makeStore(state)}>
          <HomeScreen />
        </StoreCtx.Provider>
      </MemoryRouter>
    )

    expect(html).toContain('Tidak ada hambatan besar saat ini')
    expect(html).not.toContain('Fondasi keuangan mulai kuat')
    expect(html).toContain('Pilih lintasan lanjutan')
  })

  it('menghitung target baru Naikkan target dengan benar dan menghormati batas aman 6 bulan', () => {
    const metrics = computeMetrics({
      ...emptyState,
      onboarded: true,
      profile: { ...emptyState.profile, estIncome: 5_000_000, estEssential: 2_000_000, assets: 4_400_000 },
    })

    const step1 = nextRaisedTarget({ track: 'dana_darurat', targetValue: 2 }, 2.2, metrics)
    expect(step1?.targetValue).toBe(3)

    const stepJump = nextRaisedTarget({ track: 'dana_darurat', targetValue: 2 }, 4.2, metrics)
    expect(stepJump?.targetValue).toBe(5)

    const stepMax = nextRaisedTarget({ track: 'dana_darurat', targetValue: 5 }, 5.3, metrics)
    expect(stepMax?.targetValue).toBe(6)

    expect(canRaiseMissionTarget({ track: 'dana_darurat', targetValue: 6 }, 6)).toBe(false)
    expect(createRaisedMainMission({ bottleneckId: 'healthy', track: 'dana_darurat', metricKey: 'emergency_months', targetValue: 6 }, 6.2, metrics)).toBeNull()
    expect(formatMissionExceeded('emergency_months', 4.2, 2)).toBe('Sudah melampaui target 2,2 bulan')
  })

  it('memastikan DataBasisBadge tidak meregang dan urutan mobile Beranda sesuai spesifikasi di styles.css', () => {
    const fullCss = readFileSync(join(process.cwd(), 'src', 'styles.css'), 'utf8')
    const u1Css = fullCss.slice(fullCss.indexOf('/* ---------- Poles Beranda'))
    const badgeBlock = u1Css.slice(u1Css.indexOf('.data-basis-badge'))
    expect(badgeBlock).toContain('display: inline-flex;')
    expect(badgeBlock).toContain('align-self: flex-start;')
    expect(badgeBlock).toContain('width: fit-content;')

    const expectedOrder = [
      '.home-score { order: 1;',
      '.home-priority { order: 2;',
      '.home-primary-mission { order: 3;',
      '.home-dimensions { order: 4;',
      '.home-mission { order: 5;',
      '.cashflow-summary { order: 6;',
      '.current-month-summary { order: 7;',
      '.home-notes { order: 8;',
      '.home-budget { order: 9;',
    ]
    let lastIdx = -1
    for (const rule of expectedOrder) {
      const idx = u1Css.indexOf(rule)
      expect(idx).toBeGreaterThan(lastIdx)
      lastIdx = idx
    }
  })
})
