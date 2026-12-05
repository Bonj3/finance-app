import { useMemo, useState } from 'react'
import { ChevronRight, Plus, Sparkles } from 'lucide-react'
import { pct, rp, useStore } from '../lib'
import { computeMetrics, confLabel, detectBottlenecks } from '../engine'
import { AI_ERRORS, AiError, AiErrorCode, HYP_LABEL, currentHypotheses, reportLine, runAi } from '../ai'
import { Facts, Meter } from '../ui'

export default function DiagnosisScreen() {
  const { s, saveAiResult, open } = useStore()
  const m = useMemo(() => computeMetrics(s), [s])
  const bns = useMemo(() => detectBottlenecks(m), [m])
  const { hyps, ai, stale } = useMemo(() => currentHypotheses(s, m, bns[0]), [s, m, bns])
  const plus = s.profile.plan === 'plus'
  const shown = plus ? hyps : hyps.slice(0, 1)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<AiErrorCode | null>(null)

  const compose = async () => {
    setAsking(false)
    setError(null)
    setBusy(true)
    try {
      const result = await runAi(s, m, bns[0])
      await saveAiResult(result)
    } catch (err) {
      setError(err instanceof AiError ? err.code : 'upstream')
    } finally {
      setBusy(false)
    }
  }

  if (!m.hasData)
    return (
      <div className="screen">
        <h1 className="title">Diagnosis</h1>
        <div className="card empty tall">
          <h2 className="card-title">Belum cukup data</h2>
          <p>Diagnosis membutuhkan setidaknya pendapatan dan pengeluaranmu. Catat beberapa transaksi dulu.</p>
          <button className="btn primary" onClick={() => open('add')}>
            <Plus size={16} /> Catat transaksi
          </button>
        </div>
      </div>
    )

  const months = m.emergencyMonths.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  const metrics: [string, string, string, boolean][] = [
    ['Arus kas per bulan', rp(m.cashflow), 'pendapatan − pengeluaran', m.cashflow >= 0],
    ['Rasio tabungan', pct(m.savingsRate), 'target 10% atau lebih', m.savingsRate >= 0.1],
    ['Rasio cicilan', pct(m.debtRatio), 'batas wajar 30%', m.debtRatio <= 0.3],
    ['Dana darurat', `${months} bulan`, 'target 2–3 bulan kebutuhan pokok', m.emergencyMonths >= 2],
    ['Kekayaan bersih', rp(m.netWorth), 'tabungan − utang', m.netWorth >= 0],
    ['Surplus maksimum', rp(m.maxSurplus), 'pendapatan − kebutuhan pokok', m.maxSurplus > m.income * 0.2],
  ]
  const risk = metrics.filter((x) => !x[3]).length

  return (
    <div className="screen">
      <h1 className="title">Diagnosis</h1>
      <p className="sub">{m.basis}.</p>

      <div className="diag-grid">
        <div className="diag-side">
          <section className="card dark">
            <span className="label">Hambatan utama</span>
            <h2 className="card-title big">{bns[0].title}</h2>
            <p>{bns[0].note}</p>
            <Facts items={bns[0].facts} />
            {bns.length > 1 && <p className="also">Juga terdeteksi: {bns.slice(1).map((b) => b.title.toLowerCase()).join(', ')}.</p>}
          </section>

          <div className="sec-head">
            <h2 className="sec">Metrik</h2>
            <span className="total">{risk ? `${risk} dari ${metrics.length} perlu perhatian` : 'Semua di batas wajar'}</span>
          </div>
          <dl className="card list metrics">
            {metrics.map(([label, value, hint, ok]) => (
              <div key={label} className={ok ? '' : 'risk'}>
                <dt>
                  {label}
                  <small>{hint}</small>
                </dt>
                <dd className="num">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="card ai" aria-live="polite">
            <div className="row">
              <h3 className="card-title flat">
                <Sparkles size={16} /> Pendamping AI
              </h3>
              {ai && <span className="badge">{reportLine(ai.report)}</span>}
            </div>
            {asking ? (
              <>
                <p>
                  Yang dikirim ke penyedia AI: ringkasan angka bulanan, skill, dan jam luangmu. Nama, email, dan daftar transaksi tidak ikut dikirim.
                </p>
                <div className="two">
                  <button className="btn quiet" onClick={() => setAsking(false)}>
                    Batal
                  </button>
                  <button className="btn primary" onClick={compose}>
                    Setuju, susun
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {ai
                    ? ai.note || 'Hipotesis di bawah ditulis ulang oleh AI dari angka rule engine.'
                    : stale
                      ? 'Datamu berubah sejak analisis terakhir, jadi hipotesis di bawah kembali memakai rule engine.'
                      : 'AI menulis ulang hipotesis agar lebih personal. Setiap keluarannya diperiksa validator; yang tidak lolos diganti hasil rule engine.'}
                </p>
                {ai && ai.report.rejected.length > 0 && (
                  <ul className="ai-rejects">
                    {ai.report.rejected.map((r, i) => (
                      <li key={i}>
                        Hipotesis {HYP_LABEL[r.id as keyof typeof HYP_LABEL] ?? r.id} ditolak: {r.reason}.
                      </li>
                    ))}
                  </ul>
                )}
                {error && <p className="field-error">{AI_ERRORS[error]}</p>}
                <button className="btn quiet block" disabled={busy} onClick={() => (s.profile.aiConsent ? compose() : setAsking(true))}>
                  {busy ? 'Menyusun…' : ai ? 'Susun ulang' : stale ? 'Perbarui dengan AI' : 'Susun dengan AI'}
                </button>
              </>
            )}
          </section>
        </div>

        <div className="diag-hyps">
          <div className="sec-head">
            <h2 className="sec">Hipotesis akar masalah</h2>
          </div>
          <p className="sub">Dugaan yang perlu diuji, bukan vonis.</p>

          {shown.map((h) => (
            <article key={h.id} className="card hyp">
              <div className="row top">
                <div>
                  <span className="kind">{h.source === 'ai' ? 'Disusun AI · lolos validator' : 'Rule engine'}</span>
                  <h3 className="card-title flat">{h.title}</h3>
                </div>
                <span className={'conf c-' + confLabel(h.confidence).toLowerCase()}>{h.confidence}%</span>
              </div>
              <div className="conf-line">
                <Meter value={h.confidence / 100} tone="ink" />
                <small>Keyakinan {confLabel(h.confidence).toLowerCase()}</small>
              </div>
              {h.insight && <p>{h.insight}</p>}
              <div className="hyp-cols">
                <div>
                  <h4>Dasar data</h4>
                  <ul>
                    {h.basis.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Belum diketahui</h4>
                  <ul>
                    {h.unknowns.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}

          {!plus && hyps.length > 1 && (
            <button className="card tap locked" onClick={() => open('plus')}>
              <div>
                <b>{hyps.length - 1} hipotesis lain</b>
                <small>Paket Gratis menampilkan satu. Buka semuanya dengan Ascent Plus.</small>
              </div>
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
