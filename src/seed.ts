// Data contoh: persona dari proposal (pendapatan ±Rp2,5 jt, kebutuhan pokok ±Rp2,2 jt).
import { State, Tx, addMonths, emptyState, ymd } from './lib'

export function demoState(now = new Date()): State {
  const txs: Tx[] = []
  let n = 0
  const add = (d: Date, type: Tx['type'], category: string, amount: number, note: string) => {
    if (d <= now) txs.push({ id: 'demo-' + n++, type, category, amount, date: ymd(d), note })
  }
  for (let i = -4; i <= 0; i++) {
    const m = addMonths(now, i)
    const day = (d: number) => new Date(m.getFullYear(), m.getMonth(), d)
    const v = (base: number, step: number) => base + ((i + 4) % 3) * step // variasi kecil yang tetap
    add(day(1), 'income', 'gaji', 2_500_000, 'Gaji bulanan')
    add(day(2), 'expense', 'tinggal', 750_000, 'Sewa kos')
    add(day(3), 'expense', 'tagihan', v(160_000, 15_000), 'Listrik & paket data')
    add(day(5), 'expense', 'cicilan', 300_000, 'Cicilan laptop')
    for (const d of [4, 9, 14, 19, 24, 28]) add(day(d), 'expense', 'makan', v(140_000, 10_000), 'Makan harian')
    for (const d of [6, 16, 26]) add(day(d), 'expense', 'transport', v(55_000, 5_000), 'Bensin')
    add(day(12), 'expense', 'hiburan', v(60_000, 20_000), 'Nongkrong')
    add(day(20), 'expense', 'belanja', v(70_000, 25_000), 'Kebutuhan pribadi')
  }
  return {
    ...emptyState,
    accountCreatedAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    onboarded: true,
    profile: {
      ...emptyState.profile,
      name: 'Azlan',
      skill: 'Admin & entri data',
      skillDemand: 'low',
      hoursPerWeek: 6,
      assets: 900_000,
      debts: 2_400_000,
      debtPayment: 300_000,
      estIncome: 2_500_000,
      estEssential: 2_200_000,
      budget: 2_400_000,
      plan: 'free',
    },
    txs,
  }
}
