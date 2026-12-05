import type { Metrics } from './engine'
import type { PrimaryMission, Profile } from './lib'
import type { MissionMetric, MissionTrack } from './mission'

const roundFiveThousand = (amount: number) => Math.max(5_000, Math.round(Math.max(0, amount) / 5_000) * 5_000)

function weeksRemaining(deadline: string, now: Date) {
  const end = new Date(`${deadline}T00:00:00`)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(1, Math.ceil((end.getTime() - today.getTime()) / 604_800_000))
}

export interface WeeklyMissionAction {
  title: string
  detail: string
  actionMetric: MissionMetric
  plannedAmount: number | null
  kind: 'build' | 'experiment'
}

/** Satu aksi mingguan terukur yang mendukung metrik misi utama. */
export function createWeeklyMissionAction(
  mission: Pick<PrimaryMission, 'track' | 'objective' | 'metricKey' | 'currentValue' | 'targetValue' | 'deadline'>,
  metrics: Metrics,
  now = new Date(),
  profile?: Pick<Profile, 'skill' | 'hoursPerWeek' | 'skillDemand'>
): WeeklyMissionAction {
  const weeks = weeksRemaining(mission.deadline, now)
  if (mission.track === 'naikkan_penghasilan') {
    const skill = profile?.skill.trim()
    const title = metrics.incomeSources <= 1
      ? 'Uji satu kanal penawaran baru minggu ini'
      : profile?.skillDemand === 'low' || !skill
        ? `Pilih satu skill pendamping untuk diuji${skill ? `: ${skill}` : ''}`
        : `Sisihkan ${Math.max(1, Math.min(profile?.hoursPerWeek ?? 1, 3))} jam untuk eksperimen penghasilan minggu ini`
    return {
      title,
      detail: 'Catat respons atau hasil yang benar-benar kamu dapat; pendapatan baseline diperbarui dari catatan yang memenuhi syarat.',
      actionMetric: 'experiments_done',
      plannedAmount: null,
      kind: 'experiment',
    }
  }

  if (mission.track === 'rem_pengeluaran') {
    const category = metrics.topNonEssential?.label
    const plannedAmount = metrics.topNonEssential ? Math.max(0, Math.floor((metrics.topNonEssential.amount / 4.33) / 5_000) * 5_000) : 0
    return {
      title: category ? `Batasi ${category.toLowerCase()} maksimal Rp ${plannedAmount.toLocaleString('id-ID')} minggu ini` : 'Pilih satu kategori non-pokok untuk dibatasi minggu ini',
      detail: 'Pilih batas yang realistis. Perubahan porsi pengeluaran dinilai otomatis dari baseline transaksi yang cukup.',
      actionMetric: 'experiments_done',
      plannedAmount,
      kind: 'experiment',
    }
  }

  const weeklyNeed = Math.max(0, (metrics.essential * mission.targetValue - metrics.assets) / weeks)
  const plannedAmount = roundFiveThousand(weeklyNeed)
  const amount = `Rp ${Math.round(plannedAmount).toLocaleString('id-ID')}`
  return { title: `Sisihkan ${amount} untuk dana darurat minggu ini`, detail: 'Nominal berasal dari selisih antara tabungan saat ini dan target dana darurat, dibagi rata ke minggu tersisa.', actionMetric: 'emergency_months', plannedAmount, kind: 'build' }
}

/** Mengubah dampak aktual aksi ke satuan metrik utama; hasil tetap berasal dari hitungan kode. */
export function metricAfterMissionAction(key: MissionMetric, current: number, actualAmount: number, metrics: Metrics): number {
  if (key === 'emergency_months') return metrics.essential > 0 ? current + actualAmount / metrics.essential : current
  if (key === 'debt_ratio') return metrics.income > 0 ? Math.max(0, current - actualAmount / metrics.income) : current
  if (key === 'cashflow') return current + actualAmount
  if (key === 'savings_rate') return metrics.income > 0 ? current + actualAmount / metrics.income : current
  return current + 1
}

export function trackActionMetric(track: MissionTrack): MissionMetric {
  return track === 'dana_darurat' ? 'emergency_months' : 'experiments_done'
}
