export function PaywallCard({ title, detail, onSeePlans }: { title: string; detail?: string; onSeePlans: () => void }) {
  return (
    <div className="card locked">
      <div>
        <b>{title}</b>
        {detail ? <small>{detail}</small> : null}
      </div>
      <button type="button" className="btn primary" onClick={onSeePlans}>
        Lihat paket
      </button>
    </div>
  )
}
