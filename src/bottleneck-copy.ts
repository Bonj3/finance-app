import type { BottleneckId } from './engine'
import type { DimensionId } from './score'

export const BOTTLENECK_COPY: Record<
  BottleneckId,
  { title: string; dimension: string; dimensionId: DimensionId; missionTitle: string; meaning: string }
> = {
  emergency: {
    title: 'Dana darurat masih tipis',
    dimension: 'Dana darurat (likuiditas)',
    dimensionId: 'liquidity',
    missionTitle: 'Bangun dana darurat 2 bulan',
    meaning: 'Tabungan cadanganmu belum cukup menutup kebutuhan pokok 2 bulan jika pemasukan berhenti sementara.',
  },
  debt: {
    title: 'Cicilan membebani pendapatan',
    dimension: 'Beban utang',
    dimensionId: 'debt',
    missionTitle: 'Turunkan rasio cicilan ke 30%',
    meaning: 'Porsi cicilan bulanan sudah menekan ruang gerak arus kas dan tabunganmu.',
  },
  negative_cashflow: {
    title: 'Pengeluaran melebihi pemasukan',
    dimension: 'Arus kas',
    dimensionId: 'cashflow',
    missionTitle: 'Seimbangkan arus kas bulanan',
    meaning: 'Total pengeluaran bulanan melebihi pemasukan sehingga tabungan berisiko tergerus.',
  },
  leak: {
    title: 'Belanja non-pokok mengurangi sisa',
    dimension: 'Arus kas',
    dimensionId: 'cashflow',
    missionTitle: 'Naikkan rasio tabungan ke 10%',
    meaning: 'Pengeluaran non-pokok masih memakan porsi besar dari sisa pendapatanmu.',
  },
  income_ceiling: {
    title: 'Ruang penghasilan masih terbatas',
    dimension: 'Penghasilan',
    dimensionId: 'earning',
    missionTitle: 'Uji 4 peluang penghasilan',
    meaning: 'Pemasukan habis untuk kebutuhan dasar sehingga ruang berhemat sempit dan perlu menambah kapasitas penghasilan.',
  },
  healthy: {
    title: 'Fondasi keuangan mulai kuat',
    dimension: 'Dana darurat (likuiditas)',
    dimensionId: 'liquidity',
    missionTitle: 'Jaga dana darurat hingga 3 bulan',
    meaning: 'Arus kas, rasio cicilan, dan cadangan dasarmu sudah berada di zona aman.',
  },
}

export const HEALTHY_ACHIEVED_COPY = {
  title: 'Tidak ada hambatan besar saat ini',
  meaning: 'Fondasimu sudah kuat. Kamu bisa memilih lintasan lanjutan untuk menaikkan penghasilan atau mempertebal dana darurat.',
} as const
