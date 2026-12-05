import type { DataBasis } from '../data-basis'
import { dataBasisLabel } from '../data-basis'

export default function DataBasisBadge({ basis }: { basis: DataBasis }) {
  return <span className="data-basis-badge">{dataBasisLabel(basis)}</span>
}
