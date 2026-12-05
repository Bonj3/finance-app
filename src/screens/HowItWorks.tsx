import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { pct, rp } from '../lib'
import { usePageMeta } from '../meta'
import { SCORE_DIMENSIONS, computeScore } from '../score'
import { demoState } from '../seed'
import { computeMetrics, detectBottlenecks } from '../engine'
import { BOTTLENECK_COPY } from '../bottleneck-copy'

const FLOW = [
  {
    step: '01',
    title: 'Diagnosis',
    desc: 'Mengubah catatan masuk-keluar, tabungan, dan cicilan menjadi metrik dasar serta skor 6 dimensi.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="8" y="12" width="48" height="40" rx="10" stroke="currentColor" strokeWidth="2.5" />
        <path d="M18 40l10-12 8 7 10-13" stroke="var(--c-save)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    step: '02',
    title: 'Prioritas',
    desc: 'Menentukan satu hambatan terbesar saat ini agar energimu tidak terpecah ke banyak hal sekaligus.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="11" stroke="var(--c-want)" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="4.5" fill="var(--c-need)" />
      </svg>
    ),
  },
  {
    step: '03',
    title: 'Misi',
    desc: 'Menyusun maksimal tiga aksi mingguan kecil untuk menguji dugaan akar masalah.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="12" y="10" width="40" height="44" rx="10" stroke="currentColor" strokeWidth="2.5" />
        <path d="M21 24l4 4 8-8" stroke="var(--c-save)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 39h22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    step: '04',
    title: 'Pantau',
    desc: 'Mencatat hasil eksperimen tiap tutup minggu dan menggeser keyakinan hipotesis secara bertahap.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M12 48V34m13 14V26m13 22V30m13 18V16" stroke="var(--c-need)" strokeWidth="4" strokeLinecap="round" />
        <path d="M10 52h44" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
]

const INFO_LABELS = [
  {
    tag: 'FAKTA',
    tone: 'info',
    desc: 'Data mentah yang kamu catat atau isi sendiri: nominal transaksi, tabungan, sisa utang, cicilan, skill, dan jam luang.',
  },
  {
    tag: 'KALKULASI',
    tone: 'pos',
    desc: 'Semua metrik, deteksi hambatan utama, dan skor 6 dimensi dihitung oleh rumus tetap di kode aplikasi — bukan oleh AI.',
  },
  {
    tag: 'INTERPRETASI AI',
    tone: 'warn',
    desc: 'Penjelasan opsional dari Pendamping AI atas izinmu untuk merangkai angka agregat. Setiap kalimatnya diperiksa validator otomatis.',
  },
  {
    tag: 'REKOMENDASI',
    tone: 'info',
    desc: 'Aksi mingguan kecil untuk menguji hipotesis. Kamu bebas memilih, menyelesaikan, dan mencatat hasilnya sesuai kondisimu.',
  },
]

export default function HowItWorks() {
  usePageMeta(
    'Cara kerja — Ascent',
    'Pelajari alur Diagnosis, Prioritas, Mission, Pantau, 6 dimensi skor keuangan, serta transparansi perhitungan deterministik di Ascent.',
    '/cara-kerja'
  )

  const sampleRefDate = useMemo(() => new Date('2026-12-05T00:00:00+07:00'), [])
  const sample = useMemo(() => {
    const state = demoState(sampleRefDate)
    const score = computeScore(state, undefined, sampleRefDate)
    const bottleneck = detectBottlenecks(computeMetrics(state))[0]
    return { state, score, bottleneck: bottleneck ? BOTTLENECK_COPY[bottleneck.id] : null }
  }, [sampleRefDate])

  const totalWeight = SCORE_DIMENSIONS.reduce((sum, d) => sum + d.weight, 0)

  return (
    <div className="pub-page">
      <section className="pub-page-hero">
        <div className="pub-container">
          <span className="pub-pill">Cara kerja Ascent</span>
          <h1>Dari angka nyata ke satu fokus perbaikan tiap minggu</h1>
          <p>
            Ascent memisahkan perhitungan angka (kode deterministik) dari penafsiran narasi (AI opsional yang divalidasi), supaya setiap saran tetap berpijak pada datamu.
          </p>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Alur kerja</span>
            <h2>Diagnosis → Prioritas → Mission → Pantau</h2>
          </div>
          <div className="pub-grid-4">
            {FLOW.map((item) => (
              <article key={item.step} className="card pub-step-card">
                <div className="pub-step-top">
                  <span className="pub-step-num num">{item.step}</span>
                  <div className="pub-step-svg">{item.svg}</div>
                </div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pub-sec pub-sec-alt">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">6 Dimensi Kesehatan</span>
            <h2>Bagaimana skor dihitung</h2>
            <p>
              Bobot dan rumus di bawah dibaca langsung dari konstanta kode perhitungan skor, sehingga penjelasan di halaman ini selalu selaras dengan angka di aplikasimu.
            </p>
          </div>

          <div className="card pub-table-wrap">
            <table className="pub-table" aria-label="Tabel bobot dan rumus 6 dimensi skor Ascent">
              <thead>
                <tr>
                  <th>Dimensi</th>
                  <th>Bobot</th>
                  <th>Penjelasan & Rumus</th>
                </tr>
              </thead>
              <tbody>
                {SCORE_DIMENSIONS.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="pub-dim-name">
                        <i className="pub-dot" style={{ background: `var(${d.colorVar})` }} aria-hidden="true" />
                        <b>{d.label}</b>
                      </div>
                    </td>
                    <td className="num">
                      <b>{pct(d.weight)}</b>
                    </td>
                    <td>
                      <p className="pub-dim-sum">{d.summary}</p>
                      <small className="pub-dim-formula">{d.formula}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total bobot</td>
                  <td className="num">{pct(totalWeight)}</td>
                  <td>Skor total adalah penjumlahan tertimbang dari keenam dimensi (skala 0–100).</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card pub-sample-score">
            <div className="row">
              <div>
                <span className="badge">Contoh perhitungan (data contoh)</span>
                <h3 className="card-title">Simulasi skor dari profil contoh Ascent</h3>
              </div>
              <div className="pub-sample-total">
                <span className="label">Skor total contoh</span>
                <b className="num">{sample.score.total} / 100</b>
              </div>
            </div>
            <p>
              Input contoh: rata-rata pemasukan {rp(sample.score.metrics.income)}/bulan, pengeluaran pokok {rp(sample.score.metrics.essential)}/bulan, cicilan{' '}
              {rp(sample.score.metrics.debtPayment)}/bulan, tabungan {rp(sample.state.profile.assets)}, sisa utang {rp(sample.state.profile.debts)}.
            </p>
            {sample.bottleneck && <p>Hambatan contoh: <b>{sample.bottleneck.title}</b> · dimensi {sample.bottleneck.dimension} · misi “{sample.bottleneck.missionTitle}”.</p>}
            <div className="pub-dim-grid">
              {SCORE_DIMENSIONS.map((d) => {
                const sub = sample.score.breakdown[d.id]
                const contrib = Math.round(sub * d.weight * 10) / 10
                return (
                  <div key={d.id} className="pub-dim-box">
                    <div className="row">
                      <span>{d.label}</span>
                      <b className="num">{sub}/100</b>
                    </div>
                    <div className="meter">
                      <i style={{ width: `${sub}%`, background: `var(${d.colorVar})` }} />
                    </div>
                    <small className="num">
                      Bobot {pct(d.weight)} · kontribusi {contrib.toLocaleString('id-ID')} poin
                    </small>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Transparansi informasi</span>
            <h2>Arti label di dalam Ascent</h2>
          </div>
          <div className="pub-grid-2">
            {INFO_LABELS.map((item) => (
              <article key={item.tag} className="card pub-sec-card">
                <span className={`badge pub-badge-${item.tone}`}>{item.tag}</span>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>

          <div className="card pub-disclaimer-box">
            <p>
              <b>Catatan penting:</b> Ascent adalah alat bantu refleksi keuangan pribadi, bukan nasihat keuangan resmi, bukan layanan investasi/kredit, dan tidak menjanjikan kenaikan pendapatan tertentu.
            </p>
            <Link className="btn primary" to="/daftar">
              Mulai diagnosis gratismu <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
