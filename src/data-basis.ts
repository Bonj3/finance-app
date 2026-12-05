import { computeMetrics } from './engine'
import type { State } from './lib'

export interface DataBasis { level: 0 | 1 | 2 | 3; months: number }

/** Sumber angka yang sama dengan keputusan hasData/basis pada Diagnosis. */
export function dataBasis(state: State): DataBasis {
  const metrics = computeMetrics(state)
  return { level: metrics.basisLevel, months: metrics.basisMonths }
}

export function dataBasisLabel(basis: DataBasis): string {
  return basis.level >= 2 ? `Berdasarkan ${basis.months} bulan catatan` : 'Perkiraan'
}
