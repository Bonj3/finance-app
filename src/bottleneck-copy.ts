import type { BottleneckId } from './engine'
import type { DimensionId } from './score'

export const BOTTLENECK_COPY: Record<BottleneckId, { title: string; dimension: string; dimensionId: DimensionId; missionTitle: string }> = {
  emergency: {
    title: 'Dana darurat masih tipis',
    dimension: 'Dana darurat (likuiditas)',
    dimensionId: 'liquidity',
    missionTitle: 'Bangun dana darurat 2 bulan',
  },
  debt: {
    title: 'Cicilan membebani pendapatan',
    dimension: 'Beban utang',
    dimensionId: 'debt',
    missionTitle: 'Turunkan rasio cicilan ke 30%',
  },
  negative_cashflow: {
    title: 'Pengeluaran melebihi pemasukan',
    dimension: 'Arus kas',
    dimensionId: 'cashflow',
    missionTitle: 'Seimbangkan arus kas bulanan',
  },
  leak: {
    title: 'Belanja non-pokok mengurangi sisa',
    dimension: 'Arus kas',
    dimensionId: 'cashflow',
    missionTitle: 'Naikkan rasio tabungan ke 10%',
  },
  income_ceiling: {
    title: 'Ruang penghasilan masih terbatas',
    dimension: 'Penghasilan',
    dimensionId: 'earning',
    missionTitle: 'Uji 4 peluang penghasilan',
  },
  healthy: {
    title: 'Fondasi keuangan mulai kuat',
    dimension: 'Dana darurat (likuiditas)',
    dimensionId: 'liquidity',
    missionTitle: 'Jaga dana darurat hingga 3 bulan',
  },
}
