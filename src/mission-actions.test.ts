import { describe, expect, it } from 'vitest'
import { computeMetrics, type BottleneckId } from './engine'
import { createMainMission, recommendedTrackForBottleneck } from './mission'
import { demoState } from './seed'
import { createWeeklyMissionAction } from './mission-actions'

describe('aksi mingguan yang mendukung misi utama', () => {
  const expected = new Map<BottleneckId, string>([
    ['emergency', 'dana_darurat'], ['debt', 'dana_darurat'], ['negative_cashflow', 'rem_pengeluaran'],
    ['leak', 'rem_pengeluaran'], ['income_ceiling', 'naikkan_penghasilan'], ['healthy', 'dana_darurat'],
  ])
  const now = new Date('2026-12-05T00:00:00')
  const state = demoState(now)
  const metrics = computeMetrics(state, now)

  it.each([...expected])('%s menyarankan lintasan %s dan menghasil satu aksi yang mendukungnya', (id, track) => {
    expect(recommendedTrackForBottleneck(id)).toBe(track)
    const mission = createMainMission({ id, title: id, note: '', facts: [], plain: '', headline: '' } as never, metrics, now)
    const action = createWeeklyMissionAction({ ...mission, deadline: mission.deadlineDate }, metrics, now, state.profile)
    expect(action.actionMetric).toBe(track === 'dana_darurat' ? 'emergency_months' : 'experiments_done')
    expect(action.title.length).toBeGreaterThan(0)
    if (track === 'dana_darurat') expect(Number.isFinite(action.plannedAmount)).toBe(true)
    if (track === 'rem_pengeluaran') expect(action.title).toContain('Batasi')
    if (track === 'naikkan_penghasilan') expect(action.kind).toBe('experiment')
  })

  it('nominal dana darurat memakai kebutuhan baseline, tabungan, minggu tersisa, pembulatan dan minimum', () => {
    const mission = { track: 'dana_darurat' as const, objective: 'Dana darurat', metricKey: 'emergency_months' as const, currentValue: 0.5, targetValue: 2, deadline: '2027-01-02' }
    const baseline = { ...metrics, essential: 1_000_000, assets: 1_390_000, maxSurplus: 0 }
    const action = createWeeklyMissionAction(mission, baseline, now)
    // 4 minggu tersisa: ((Rp1.000.000 × 2) − Rp1.390.000) ÷ 4 = Rp152.500, dibulatkan ke Rp155.000.
    expect(action.plannedAmount).toBe(155_000)
    expect((action.plannedAmount ?? 0) % 5_000).toBe(0)
    const min = createWeeklyMissionAction({ ...mission, targetValue: 1 }, { ...baseline, assets: 5_000_000 }, now)
    expect(min.plannedAmount).toBe(5_000)
  })
})
