import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Check } from 'lucide-react'
import { formatIdDate, rp, useStore } from '../lib'
import { usePageMeta } from '../meta'
import {
  MENTOR_STATUS_LABEL,
  PAID_PLAN_IDS,
  PLAN_LABEL,
  PLAN_LIMITS,
  PLAN_PRICE_IDR,
  PLAN_SPECS,
  TEST_MODE_LABEL,
  diagnosisQuotaLabel,
  isPaidPlan,
  type PaidPlanId,
  type PlanId,
} from '../plans'

interface SubscriptionHistoryItem {
  id: string
  plan: PaidPlanId
  status: 'active' | 'cancelled'
  price_idr: number
  mode: string
  started_at: string
  renews_at: string | null
  cancelled_at: string | null
}

interface SubscriptionPayload {
  plan: PlanId
  subscription: SubscriptionHistoryItem | null
  quotas: {
    diagnosisUsed: number
    diagnosisLimit: number | null
    diagnosisLabel: string
    tracksActive: number
    tracksLimit: number
  }
  history: SubscriptionHistoryItem[]
}

export default function SubscriptionScreen() {
  usePageMeta(
    'Langganan & Paket — Ascent',
    'Kelola paket Ascent, lihat kuota diagnosis, dan aktifkan paket uji tanpa transaksi nyata.',
    '/app/langganan'
  )

  const { s, reloadState, go } = useStore()
  const [data, setData] = useState<SubscriptionPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<PaidPlanId>(s.profile.plan === 'pro' ? 'pro' : 'plus')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const loadSubscription = useCallback(async () => {
    try {
      const res = await fetch('/api/subscription', { credentials: 'include' })
      if (!res.ok) throw new Error('failed')
      const body = (await res.json()) as SubscriptionPayload
      setData(body)
      if (isPaidPlan(body.plan)) setSelected(body.plan)
    } catch {
      setError('Gagal memuat status langganan dari server.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSubscription()
  }, [loadSubscription])

  const currentPlan = data?.plan ?? s.profile.plan
  const limits = PLAN_LIMITS[currentPlan]
  const diagnosisLabel = data?.quotas.diagnosisLabel ?? diagnosisQuotaLabel(s.diagnosisUsed ?? 0, limits.diagnosisPerMonth)

  const activate = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await fetch('/api/subscription', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: selected }),
      })
      if (!res.ok) throw new Error('failed')
      await reloadState()
      await loadSubscription()
      setConfirmCancel(false)
      setNotice(`Paket Ascent ${PLAN_LABEL[selected]} aktif (${TEST_MODE_LABEL}).`)
    } catch {
      setError('Gagal mengaktifkan paket uji. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await fetch('/api/subscription', { method: 'DELETE', credentials: 'include' })
      if (!res.ok) throw new Error('failed')
      await reloadState()
      await loadSubscription()
      setConfirmCancel(false)
      setNotice('Langganan dibatalkan. Paketmu kembali ke Gratis.')
    } catch {
      setError('Gagal membatalkan langganan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const selectedSpec = PLAN_SPECS.find((p) => p.id === selected)!

  return (
    <div className="screen">
      <header className="page-head">
        <div className="page-head-main">
          <button type="button" className="link" onClick={() => go('profile')}>
            <ArrowLeft size={16} /> Kembali ke profil
          </button>
          <h1 className="title">Langganan & paket</h1>
          <p className="page-sub">{TEST_MODE_LABEL}. Harga merupakan asumsi uji di localhost.</p>
        </div>
        <span className="badge">{TEST_MODE_LABEL}</span>
      </header>

      {notice && (
        <p className="hint-box" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="hint-box warn" role="alert">
          {error}
        </p>
      )}

      <div className="grid-12 sub-grid">
        <section className="card form span-6" aria-label="Status paket saat ini">
          <span className="label">Paket saat ini</span>
          <h2 className="card-title">Ascent {PLAN_LABEL[currentPlan]}</h2>
          <dl className="facts">
            <div>
              <dt>Kuota diagnosis</dt>
              <dd className="num">{diagnosisLabel}</dd>
            </div>
            <div>
              <dt>Lintasan aktif</dt>
              <dd className="num">
                {data ? `${data.quotas.tracksActive} dari ${data.quotas.tracksLimit}` : `Maksimal ${limits.tracks}`}
              </dd>
            </div>
            <div>
              <dt>Pendamping AI & misi mingguan</dt>
              <dd>{limits.ai ? 'Aktif' : 'Terkunci (Plus / Pro)'}</dd>
            </div>
            <div>
              <dt>Laporan bulanan, simulasi & mentor</dt>
              <dd>{currentPlan === 'pro' ? MENTOR_STATUS_LABEL : 'Pro (' + MENTOR_STATUS_LABEL + ')'}</dd>
            </div>
          </dl>

          {isPaidPlan(currentPlan) && (
            confirmCancel ? (
              <div className="confirm-delete">
                <p>
                  <b>Batalkan langganan uji sekarang?</b> Paketmu akan langsung kembali ke Gratis.
                </p>
                <div className="two">
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => setConfirmCancel(false)}>
                    Batal
                  </button>
                  <button type="button" className="btn danger" disabled={busy} onClick={() => void cancel()}>
                    Ya, batalkan langganan
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn secondary" disabled={busy} onClick={() => setConfirmCancel(true)}>
                Batalkan langganan
              </button>
            )
          )}
        </section>

        <section className="card form span-6" aria-label="Pilih dan aktifkan paket uji">
          <span className="label">Pilih paket uji</span>
          <div className="sub-plan-options" role="radiogroup" aria-label="Pilihan paket berbayar">
            {PAID_PLAN_IDS.map((id) => {
              const spec = PLAN_SPECS.find((p) => p.id === id)!
              const active = selected === id
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={'card mission-track-option' + (active ? ' selected' : '')}
                  onClick={() => setSelected(id)}
                >
                  <span className="row">
                    <b>Ascent {spec.name}</b>
                    <span className="num">{rp(PLAN_PRICE_IDR[id])}/bln</span>
                  </span>
                  <span>{spec.tagline}</span>
                </button>
              )
            })}
          </div>

          <div className="sub-checkout-summary">
            <span className="label">Ringkasan harga</span>
            <div className="row">
              <b>Ascent {selectedSpec.name}</b>
              <b className="num">{rp(PLAN_PRICE_IDR[selected])}/bulan</b>
            </div>
            <ul className="perks">
              {selectedSpec.features.map((f) => (
                <li key={f.label}>
                  <Check size={16} strokeWidth={2.6} aria-hidden="true" />
                  <span>
                    {f.label} {f.badge && <span className="badge">{f.badge}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <p className="hint-box">{TEST_MODE_LABEL}. Tidak ada kartu kredit atau penagihan nyata.</p>
          </div>

          <button
            type="button"
            className="btn primary block"
            disabled={busy || loading || currentPlan === selected}
            onClick={() => void activate()}
          >
            {currentPlan === selected ? `Paket ${PLAN_LABEL[selected]} sedang aktif` : busy ? 'Memproses…' : 'Aktifkan (mode uji)'}
          </button>
        </section>

        <section className="card form span-12" aria-label="Riwayat langganan">
          <h2 className="card-title">Riwayat langganan</h2>
          {loading ? (
            <p className="fine left">Memuat riwayat…</p>
          ) : !data?.history.length ? (
            <p className="fine left">Belum ada riwayat aktivasi langganan uji.</p>
          ) : (
            <dl className="card list metrics sub-history-list">
              {data.history.map((item) => (
                <div key={item.id}>
                  <dt>
                    Ascent {PLAN_LABEL[item.plan]} · <span className="badge">{item.mode === 'test' ? 'uji' : item.mode}</span>
                    <small>
                      Mulai {formatIdDate(item.started_at.slice(0, 10))}
                      {item.cancelled_at ? ` · Dibatalkan ${formatIdDate(item.cancelled_at.slice(0, 10))}` : ''}
                    </small>
                  </dt>
                  <dd className="num">
                    {rp(Number(item.price_idr))}
                    <small>{item.status === 'active' ? 'Aktif' : 'Dibatalkan'}</small>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </div>
  )
}
