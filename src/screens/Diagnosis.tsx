import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Plus, Sparkles } from 'lucide-react'
import { pct, rp, useStore } from '../lib'
import { computeMetrics, confLabel, detectBottlenecks, formatEmergencyMonths } from '../engine'
import { AI_ERRORS, AiError, AiErrorCode, HYP_LABEL, currentHypotheses, reportLine, runAi } from '../ai'
import { Facts, Meter } from '../ui'
import { BOTTLENECK_COPY } from '../bottleneck-copy'
import { dataBasis } from '../data-basis'
import DataBasisBadge from '../components/DataBasisBadge'
import { PaywallCard } from '../components/PaywallCard'
import { diagnosisQuotaLabel, planLimits } from '../plans'

export default function DiagnosisScreen() {
  const { s, saveProfile, saveAiResult, open } = useStore()
  const m = useMemo(() => computeMetrics(s), [s])
  const bns = useMemo(() => detectBottlenecks(m), [m])
  const primary = bns[0]
  const { hyps, ai, stale } = useMemo(() => currentHypotheses(s, m, primary), [s, m, primary])
  const limits = planLimits(s.profile.plan)
  const hasAi = limits.ai
  const basis = dataBasis(s)
  const shown = hasAi ? hyps : hyps.slice(0, 1)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<AiErrorCode | null>(null)
  const [consentError, setConsentError] = useState(false)
  const [diagnosisUsed, setDiagnosisUsed] = useState(s.diagnosisUsed ?? 0)
  const [diagBusy, setDiagBusy] = useState(false)
  const [diagNotice, setDiagNotice] = useState('')
  const [diagLocked, setDiagLocked] = useState(false)

  useEffect(() => {
    setDiagnosisUsed(s.diagnosisUsed ?? 0)
    if (limits.diagnosisPerMonth != null && (s.diagnosisUsed ?? 0) >= limits.diagnosisPerMonth) {
      setDiagLocked(true)
    } else {
      setDiagLocked(false)
    }
  }, [s.diagnosisUsed, limits.diagnosisPerMonth])

  const quotaText = diagnosisQuotaLabel(diagnosisUsed, limits.diagnosisPerMonth)

  const runFullDiagnosis = async () => {
    setDiagBusy(true)
    setDiagNotice('')
    try {
      const res = await fetch('/api/diagnosis', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const body = await res.json().catch(() => null)
      if (res.status === 403 && body?.error === 'plan_required') {
        const limit = limits.diagnosisPerMonth ?? 1
        setDiagnosisUsed(limit)
        setDiagLocked(true)
        return
      }
      if (res.ok && body) {
        setDiagnosisUsed(Number(body.diagnosisUsed ?? diagnosisUsed + 1))
        setDiagNotice('Diagnosis penuh bulan ini selesai dicatat.')
      }
    } finally {
      setDiagBusy(false)
    }
  }

  const compose = async (grantConsent = false) => {
    if (!primary) return
    setAsking(false)
    setError(null)
    setConsentError(false)
    setBusy(true)
    try {
      if (grantConsent) {
        const saved = await saveProfile({ aiConsent: true }, { immediate: true })
        if (!saved) {
          setConsentError(true)
          return
        }
      }
      const result = await runAi(s, m, primary)
      await saveAiResult(result)
    } catch (err) {
      setError(err instanceof AiError ? err.code : 'upstream')
    } finally {
      setBusy(false)
    }
  }

  if (!m.hasData || !primary)
    return (
      <div className="screen">
        <header className="page-head"><div className="page-head-main"><h1 className="title">Diagnosis</h1></div></header>
        <div className="card empty tall diagnosis-empty-state" role="status">
          <span className="diagnosis-empty-icon" aria-hidden="true"><AlertCircle size={26} /></span>
          <span className="badge">Data diagnosis belum lengkap</span>
          <h2 className="card-title">{!m.hasData ? 'Belum cukup data' : 'Pemasukan belum ditemukan pada periode analisis'}</h2>
          <p>{!m.hasData ? 'Diagnosis membutuhkan data pemasukan dan pengeluaran. Catat transaksi agar analisis keuanganmu bisa disusun.' : `Saat ini perhitungan memakai ${m.basis.toLowerCase()}. Kamu tidak harus menunggu sebulan penuh; pastikan ada transaksi bertipe pemasukan pada periode tersebut. Jika sudah ada, periksa tanggal dan jenis transaksinya.`}</p>
          <button className="btn primary" onClick={() => open('add')}>
            <Plus size={16} /> Catat transaksi
          </button>
        </div>
      </div>
    )

  const metrics: [string, string, string, boolean][] = [
    ['Arus kas per bulan', rp(m.cashflow), 'pendapatan − pengeluaran', m.cashflow >= 0],
    ['Rasio tabungan', pct(m.savingsRate), 'target 10% atau lebih', m.savingsRate >= 0.1],
    ['Rasio cicilan', pct(m.debtRatio), 'batas wajar 30%', m.debtRatio <= 0.3],
    ['Dana darurat', formatEmergencyMonths(m.emergencyMonths), 'target 2–3 bulan kebutuhan pokok', m.emergencyMonths >= 2],
    ['Kekayaan bersih', rp(m.netWorth), 'tabungan − utang', m.netWorth >= 0],
    ['Surplus maksimum', rp(m.maxSurplus), 'pendapatan − kebutuhan pokok', m.maxSurplus > m.income * 0.2],
  ]
  const risk = metrics.filter((x) => !x[3]).length

  return (
    <div className="screen">
      <header className="page-head">
        <div className="page-head-main">
          <h1 className="title">Diagnosis</h1>
          <DataBasisBadge basis={basis} />
          <p className="page-sub">Angka diagnosis dihitung dari data yang kamu masukkan. {quotaText}.</p>
        </div>
        {limits.diagnosisPerMonth != null && (
          <div className="page-actions">
            <button type="button" className="btn secondary" disabled={diagBusy || diagLocked} onClick={() => void runFullDiagnosis()}>
              {diagBusy ? 'Memproses…' : 'Jalankan diagnosis penuh'}
            </button>
          </div>
        )}
      </header>
      {diagNotice && <p className="hint-box" role="status">{diagNotice}</p>}
      {diagLocked && (
        <PaywallCard
          title="Kuota diagnosis penuh bulan ini tercapai"
          detail={quotaText}
          onSeePlans={() => open('plus')}
        />
      )}

      <div className="grid-12 diag-grid">
        <div className="diag-side span-6">
          <section className="card dark">
            <span className="label">Hambatan utama</span>
            <h2 className="card-title big">{BOTTLENECK_COPY[primary.id].title}</h2>
            <p>Dimensi terkait: {BOTTLENECK_COPY[primary.id].dimension}</p>
            <p>{primary.note}</p>
            <Facts items={primary.facts} />
            {bns.length > 1 && <p className="also">Juga terdeteksi: {bns.slice(1).map((b) => BOTTLENECK_COPY[b.id].title.toLowerCase()).join(', ')}.</p>}
          </section>

          <div className="sec-head">
            <h2 className="sec">Metrik</h2>
            <span className="total">{m.basisLevel < 2 ? 'Belum cukup data untuk menilai' : risk ? `${risk} dari ${metrics.length} perlu perhatian` : 'Semua di batas wajar'}</span>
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
            <p className="fine left">Interpretasi AI bukan nasihat keuangan resmi; pertimbangkan kondisimu sebelum bertindak.</p>
            {!hasAi ? (
              <PaywallCard
                title="Pendamping AI tersedia di Plus dan Pro"
                detail={quotaText}
                onSeePlans={() => open('plus')}
              />
            ) : asking ? (
              <>
                <p>
                  Yang dikirim ke penyedia AI: ringkasan angka bulanan, skill, dan jam luangmu. Nama, email, dan daftar transaksi tidak ikut dikirim.
                </p>
                <div className="two">
                  <button className="btn secondary" onClick={() => setAsking(false)}>
                    Batal
                  </button>
                  <button className="btn primary" onClick={() => void compose(true)}>
                    Setuju, susun
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {ai
                    ? ai.note || 'Dugaan di bawah ditulis ulang oleh AI dari angka perhitungan awal.'
                    : stale
                      ? 'Datamu berubah sejak analisis terakhir, jadi dugaan di bawah kembali memakai perhitungan awal.'
                      : 'AI menulis ulang dugaan agar lebih personal. Setiap keluarannya diperiksa otomatis; yang tidak lolos diganti hasil perhitungan awal.'}
                </p>
                {ai && ai.report.rejected.length > 0 && (
                  <ul className="ai-rejects">
                    {ai.report.rejected.map((r, i) => (
                      <li key={i}>
                        Dugaan {HYP_LABEL[r.id as keyof typeof HYP_LABEL] ?? r.id} ditolak: {r.reason}.
                      </li>
                    ))}
                  </ul>
                )}
                {error && <p className="field-error">{AI_ERRORS[error]}</p>}
                {consentError && <p className="field-error">Izin AI belum tersimpan. Periksa koneksi, lalu coba lagi.</p>}
                <button className="btn secondary block" disabled={busy} onClick={() => (s.profile.aiConsent ? compose() : setAsking(true))}>
                  {busy ? 'Menyusun…' : ai ? 'Susun ulang' : stale ? 'Perbarui dengan AI' : 'Susun dengan AI'}
                </button>
              </>
            )}
          </section>
        </div>

        <div className="diag-hyps span-6">
          <div className="sec-head">
            <h2 className="sec">Dugaan penyebab</h2>
          </div>
          <p className="sub">Dugaan yang perlu diuji, bukan vonis.</p>

          {shown.map((h) => (
            <article key={h.id} className="card hyp">
              <div className="row top">
                <div>
                  <span className="kind">{h.source === 'ai' ? 'Disusun AI · lolos pemeriksa otomatis' : 'Dugaan awal'}</span>
                  <h3 className="card-title flat">{h.title}</h3>
                </div>
                <span className={'conf c-' + confLabel(h.confidence).toLowerCase()}>{h.confidence}%</span>
              </div>
              <div className="conf-line">
                <Meter value={h.confidence / 100} tone="ink" />
                <small>Tingkat keyakinan {confLabel(h.confidence).toLowerCase()}</small>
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
              <div className="recommendation-guide">
                <div><span className="badge">FAKTA</span><p>{h.basis[0] ?? 'Data belum cukup untuk merangkum fakta.'}</p></div>
                <div><span className="badge">KALKULASI</span><p>Tingkat keyakinan dugaan awal: {h.confidence}%.</p></div>
                <div><span className="badge">INTERPRETASI AI</span><p>{h.source === 'ai' && h.insight ? h.insight : 'Belum ada interpretasi AI; ini masih dugaan perhitungan awal.'}</p></div>
                <div><span className="badge">REKOMENDASI</span><p>Periksa hal yang belum diketahui: {h.unknowns[0] ?? 'catat data tambahan.'}</p></div>
                <dl className="recommendation-questions"><div><dt>Apa yang terjadi?</dt><dd>{h.basis[0] ?? 'Belum ada fakta yang cukup.'}</dd></div><div><dt>Mengapa penting?</dt><dd>Informasi ini membantu menilai apakah dugaan tersebut sesuai kondisimu.</dd></div><div><dt>Apa yang dilakukan?</dt><dd>{h.unknowns[0] ? `Periksa: ${h.unknowns[0]}` : 'Lanjutkan mencatat kondisimu.'}</dd></div><div><dt>Mengapa tindakan ini?</dt><dd>Langkah kecil ini membantu menguji dugaan sebelum memilih perubahan berikutnya.</dd></div></dl>
              </div>
            </article>
          ))}

          {!hasAi && hyps.length > 1 && (
            <PaywallCard
              title={`${hyps.length - 1} dugaan lain`}
              detail={`Paket Gratis menampilkan satu. ${quotaText}`}
              onSeePlans={() => open('plus')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
