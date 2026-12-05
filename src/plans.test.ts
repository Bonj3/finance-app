import { describe, expect, it } from 'vitest'
import { PLAN_LIMITS, PLAN_PRICE_IDR, TRACK_LIMIT, diagnosisQuotaLabel, isPaidPlan, planLimits } from './plans'

describe('paket langganan uji', () => {
  it('memakai harga uji Plus 25.000 dan Pro 59.000', () => {
    expect(PLAN_PRICE_IDR.plus).toBe(25_000)
    expect(PLAN_PRICE_IDR.pro).toBe(59_000)
  })

  it('menyelaraskan TRACK_LIMIT dengan batas lintasan paket', () => {
    expect(TRACK_LIMIT.free).toBe(PLAN_LIMITS.free.tracks)
    expect(TRACK_LIMIT.plus).toBe(PLAN_LIMITS.plus.tracks)
    expect(TRACK_LIMIT.pro).toBe(PLAN_LIMITS.pro.tracks)
  })

  it('membebaskan AI, misi mingguan, dan reassess hanya di plus/pro', () => {
    expect(planLimits('free').ai).toBe(false)
    expect(planLimits('free').weeklyMissions).toBe(false)
    expect(planLimits('plus').ai).toBe(true)
    expect(planLimits('pro').weeklyReassess).toBe(true)
    expect(isPaidPlan('free')).toBe(false)
    expect(isPaidPlan('pro')).toBe(true)
  })

  it('menandai sesi mentor Pro sebagai segera hadir', () => {
    expect(PLAN_LIMITS.pro.mentor).toBe('soon')
    expect(PLAN_LIMITS.plus.mentor).toBe(false)
  })

  it('menyusun label kuota diagnosis dalam format Indonesia', () => {
    expect(diagnosisQuotaLabel(1, 1)).toBe('1 dari 1 diagnosis bulan ini terpakai')
    expect(diagnosisQuotaLabel(0, null)).toBe('Diagnosis penuh tidak terbatas bulan ini')
  })
})
