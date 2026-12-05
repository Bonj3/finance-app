import { Link } from 'react-router-dom'

export type PaywallFeature = 'ai' | 'diagnosis' | 'weekly_missions' | 'weekly_reassess' | 'tracks'

export function PaywallCard({
  title,
  detail,
  feature,
  onSeePlans,
}: {
  title: string
  detail?: string
  feature?: PaywallFeature
  onSeePlans?: () => void
}) {
  const recordHit = () => {
    if (feature && typeof fetch === 'function') {
      void fetch('/api/subscription/paywall-hit', {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature }),
      }).catch(() => {})
    }
  }

  return (
    <div className="card locked">
      <div>
        <b>{title}</b>
        {detail ? <small>{detail}</small> : null}
      </div>
      {onSeePlans ? (
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            recordHit()
            onSeePlans()
          }}
        >
          Lihat paket
        </button>
      ) : (
        <Link className="btn primary" to="/app/langganan" onClick={recordHit}>
          Lihat paket
        </Link>
      )}
    </div>
  )
}
