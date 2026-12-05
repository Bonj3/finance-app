import { describe, expect, it } from 'vitest'
import { computeMetrics, detectBottlenecks } from './engine'
import { createMainMission, formatMissionChange, formatMissionValue, progressToward, updateMissionProgress, nextMissionStatus, recommendedTrackForBottleneck } from './mission'
import { demoState } from './seed'
import { formatIdDate, formatIdDateRange } from './lib'

describe('mission utama deterministik', () => {
  it('menentukan target dan tenggat sesuai bottleneck', () => {
    const s = demoState(new Date('2026-12-05T12:00:00+07:00'))
    const m = computeMetrics(s, new Date('2026-12-05T12:00:00+07:00'))
    const bns = detectBottlenecks(m)
    const bottleneck = (id: typeof bns[number]['id']) => ({ ...(bns[0]), id })
    const emergency = createMainMission(bottleneck('emergency'), m, new Date('2026-12-05T12:00:00+07:00'))
    expect(emergency.metricKey).toBe('emergency_months')
    expect(emergency.targetValue).toBe(2)
    expect(emergency.deadlineMonths).toBeGreaterThanOrEqual(1)
    expect(emergency.deadlineMonths).toBeLessThanOrEqual(6)
    const debt = createMainMission(bottleneck('debt'), m)
    expect([debt.track, debt.metricKey, debt.targetValue, debt.deadlineMonths]).toEqual(['dana_darurat', 'emergency_months', 2, 3])
    const income = createMainMission(bottleneck('income_ceiling'), m)
    expect([income.track, income.metricKey, income.targetValue, income.deadlineWeeks]).toEqual(['naikkan_penghasilan', 'monthly_income', m.income + Math.max(50_000, Math.ceil(m.income * .1 / 5_000) * 5_000), 4])
    const leak = createMainMission(bottleneck('leak'), m)
    expect(leak.track).toBe('rem_pengeluaran')
  })

  it('memetakan bottleneck ke rekomendasi lintasan dan memformat nilai tanpa float mentah', () => {
    expect(recommendedTrackForBottleneck('emergency')).toBe('dana_darurat')
    expect(recommendedTrackForBottleneck('debt')).toBe('dana_darurat')
    expect(recommendedTrackForBottleneck('income_ceiling')).toBe('naikkan_penghasilan')
    expect(recommendedTrackForBottleneck('leak')).toBe('rem_pengeluaran')
    expect(recommendedTrackForBottleneck('negative_cashflow')).toBe('rem_pengeluaran')
    expect(formatMissionValue('emergency_months', .8)).toBe('0,8 bulan')
    expect(formatMissionValue('monthly_income', 1_250_000)).toBe('Rp 1.250.000')
    expect(formatMissionValue('non_essential_share', .275)).toBe('28%')
    expect(formatMissionChange('emergency_months', .5, .8)).toBe('+0,3 bulan')
    expect(formatIdDate('2027-02-05')).toBe('5 Februari 2027')
    expect(formatIdDateRange('2026-11-30', '2026-12-06')).toBe('30 Nov – 6 Des 2026')
  })

  it('menghitung progres dari arah start ke target dan bisa dikoreksi', () => {
    expect(progressToward(0.6, 0.45, 0.3)).toBe(50)
    expect(progressToward(-100, -50, 0)).toBe(50)
    const s = demoState()
    const m = computeMetrics(s)
    const mission = createMainMission(detectBottlenecks(m)[0], m)
    expect(updateMissionProgress(mission, mission.targetValue).progress).toBe(100)
    expect(nextMissionStatus(mission, mission.targetValue)).toBe('done')
    expect(nextMissionStatus({ ...mission, startValue: 0.6, targetValue: 0.3, bottleneckId: 'debt' }, 0.5, 'leak')).toBe('replaced')
  })
})
