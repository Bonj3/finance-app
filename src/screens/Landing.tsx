import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Lock, ShieldCheck, Sparkles } from 'lucide-react'
import { computeMetrics, detectBottlenecks } from '../engine'
import { emptyState } from '../lib'
import { usePageMeta } from '../meta'
import { SCORE_DIMENSIONS, computeScore } from '../score'
import { MoneyInput } from '../ui'
import { BOTTLENECK_COPY } from '../bottleneck-copy'

const RESEARCH_FACTS = [
  {
    stat: '66,46% vs 80,51%',
    title: 'Jarak literasi dan inklusi keuangan',
    body: 'Survei Nasional Literasi dan Inklusi Keuangan (SNLIK) mencatat indeks literasi keuangan 66,46% dibanding inklusi keuangan 80,51%. Akses ke produk keuangan sudah luas, tetapi pemahaman pengelolaannya masih tertinggal.',
    source: 'SNLIK 2025 — OJK & BPS',
    href: 'https://ojk.go.id/id/berita-dan-kegiatan/siaran-pers/Pages/OJK-dan-BPS-Umumkan-Hasil-Survei-Nasional-Literasi-dan-Inklusi-Keuangan-SNLIK-Tahun-2025.aspx',
  },
  {
    stat: '48,22%',
    title: 'Porsi pembiayaan bermasalah di usia produktif',
    body: 'Kelompok usia 19–34 tahun menyumbang 48,22% dari total outstanding pembiayaan bermasalah (TWP90) fintech lending per Juli 2026 menurut pernyataan OJK.',
    source: 'Kontan — pernyataan OJK (Juli 2026)',
    href: 'https://keuangan.kontan.co.id/news/kelompok-usia-19-34-tahun-dominasi-pembiayaan-bermasalah-fintech-lending-juli',
  },
  {
    stat: 'Rp105,63 triliun',
    title: 'Skala pembiayaan pinjaman daring',
    body: 'OJK mencatat total outstanding pembiayaan pinjaman daring (pinjol) mencapai Rp105,63 triliun per Juli 2026 — menunjukkan besarnya ketergantungan pada pembiayaan jangka pendek.',
    source: 'ANTARA News — data OJK (Juli 2026)',
    href: 'https://www.antaranews.com/berita/5730101/ojk-catat-pembiayaan-pinjol-capai-rp10563-triliun-pada-juli-2026',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Diagnosis',
    desc: 'Hitung arus kas, rasio kebutuhan pokok, cicilan, dan dana darurat secara deterministik dari angka nyata.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="8" y="12" width="48" height="40" rx="10" stroke="currentColor" strokeWidth="2.5" />
        <path d="M18 40l10-12 8 7 10-13" stroke="var(--c-save)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="46" cy="22" r="3.5" fill="var(--c-need)" />
      </svg>
    ),
  },
  {
    step: '02',
    title: 'Prioritas',
    desc: 'Temukan satu hambatan terbesar saat ini: batas penghasilan, kebocoran keinginan, cicilan, atau dana darurat.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="12" stroke="var(--c-want)" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="4.5" fill="var(--c-need)" />
      </svg>
    ),
  },
  {
    step: '03',
    title: 'Mission',
    desc: 'Uji hipotesis lewat langkah mingguan kecil yang sesuai dengan skill dan jam luangmu.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="12" y="10" width="40" height="44" rx="10" stroke="currentColor" strokeWidth="2.5" />
        <path d="M21 24l4 4 8-8" stroke="var(--c-save)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 39h22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M21 46h14" stroke="var(--c-need)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    step: '04',
    title: 'Pantau',
    desc: 'Lihat perkembangan skor dan catat hasil eksperimen tiap minggu untuk memperbarui diagnosis.',
    svg: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M12 48V34m13 14V26m13 22V30m13 18V16" stroke="var(--c-need)" strokeWidth="4" strokeLinecap="round" />
        <path d="M10 52h44" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
]

const PERSONAS = [
  {
    tag: 'Contoh persona',
    role: 'Mahasiswa tingkat akhir',
    situation: 'Uang saku dan kerja paruh waktu habis untuk kebutuhan dasar, belum tahu skill mana yang laku dijual.',
    focus: 'Menguji permintaan skill di pasar kerja dan memetakan waktu luang 6 jam/minggu.',
  },
  {
    tag: 'Contoh persona',
    role: 'Lulusan baru',
    situation: 'Baru mendapat gaji pertama, tetapi sisa tabungan akhir bulan selalu tipis karena pengeluaran kecil tak tercatat.',
    focus: 'Menjaga batas belanja non-pokok dan membangun dana darurat 2 bulan kebutuhan.',
  },
  {
    tag: 'Contoh persona',
    role: 'Freelancer',
    situation: 'Pemasukan naik-turun tiap bulan dan cicilan alat kerja terasa menekan arus kas saat proyek sepi.',
    focus: 'Menstabilkan penyangga kas dan menambah kanal penawaran rutin tiap minggu.',
  },
]

export default function Landing() {
  usePageMeta(
    'Ascent — Ketahui apa yang sebenarnya menghambat keuanganmu',
    'Ascent membantumu mendiagnosis hambatan utama keuangan secara deterministik dan mengujinya lewat misi mingguan.',
    '/'
  )

  const [income, setIncome] = useState(2_500_000)
  const [essential, setEssential] = useState(2_200_000)
  const [assets, setAssets] = useState(900_000)

  const diagnosis = useMemo(() => {
    if (income <= 0) return null
    const state = {
      ...emptyState,
      onboarded: true,
      profile: {
        ...emptyState.profile,
        estIncome: income,
        estEssential: essential,
        assets,
      },
    }
    const metrics = computeMetrics(state)
    const bottleneck = detectBottlenecks(metrics)[0]
    if (!bottleneck) return null
    const score = computeScore(state, metrics)
    return { bottleneck, score }
  }, [income, essential, assets])

  return (
    <div className="pub-landing">
      {/* a. Hero */}
      <section className="pub-hero">
        <div className="pub-hero-stars" aria-hidden="true">
          <StarIcon className="pub-star s1" />
          <StarIcon className="pub-star s2" />
          <StarIcon className="pub-star s3" />
        </div>
        <div className="pub-container pub-hero-inner">
          <div className="pub-hero-copy">
            <span className="pub-pill">AI Financial Mentor · Kalkulasi Deterministik</span>
            <h1 className="pub-hero-title">Ketahui apa yang sebenarnya menghambat keuanganmu</h1>
            <p className="pub-hero-sub">
              Bukan sekadar mencatat keluar-masuk uang. Ascent menghitung metrik keuanganmu dengan rumus pasti, menemukan hambatan terbesarnya, lalu menyusun aksi mingguan untuk mengujinya.
            </p>
            <div className="pub-hero-cta">
              <Link className="pub-cta pub-cta-lg" to="/daftar">
                Mulai gratis <ArrowRight size={18} />
              </Link>
              <Link className="pub-ghost" to="/cara-kerja">
                Lihat cara kerja
              </Link>
              <Link className="pub-ghost" to="/harga">
                Lihat harga
              </Link>
            </div>
          </div>

          {/* b. Kalkulator Coba dulu tanpa daftar */}
          <div className="pub-calc card" aria-label="Kalkulator diagnosis cepat tanpa daftar">
            <div className="pub-calc-head">
              <span className="badge">Coba dulu tanpa daftar</span>
              <h2>Cek hambatan utamamu dalam 10 detik</h2>
            </div>

            <div className="pub-calc-inputs">
              <label className="field">
                <span className="field-label">Pendapatan per bulan</span>
                <MoneyInput value={income} onChange={setIncome} />
              </label>
              <label className="field">
                <span className="field-label">Pengeluaran pokok per bulan</span>
                <MoneyInput value={essential} onChange={setEssential} />
              </label>
              <label className="field">
                <span className="field-label">Tabungan saat ini</span>
                <MoneyInput value={assets} onChange={setAssets} />
              </label>
            </div>

            <div className="pub-calc-result" aria-live="polite">
              {diagnosis ? (
                <>
                  <div className="pub-calc-score">
                    <div>
                      <span className="label">Hasil diagnosis awal (di perangkatmu)</span>
                      <h3 className="pub-calc-headline">{BOTTLENECK_COPY[diagnosis.bottleneck.id].title}</h3>
                    </div>
                    <div className="pub-calc-total">
                      <span className="label">Skor</span>
                      <b className="num">{diagnosis.score.total}/100</b>
                    </div>
                  </div>
                  <p>{diagnosis.bottleneck.note}</p>
                  <div className="pub-calc-dims" aria-label="Skor 6 dimensi">
                    {SCORE_DIMENSIONS.map((d) => {
                      const val = diagnosis.score.breakdown[d.id]
                      return (
                        <div key={d.id} className="pub-calc-dim">
                          <div className="row">
                            <span>{d.label}</span>
                            <b className="num">{val}</b>
                          </div>
                          <div className="meter">
                            <i style={{ width: `${val}%`, background: `var(${d.colorVar})` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {diagnosis.bottleneck.facts.length > 0 && (
                    <dl className="facts">
                      {diagnosis.bottleneck.facts.slice(0, 3).map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd className="num">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </>
              ) : (
                <p className="pub-calc-empty">Masukkan perkiraan pendapatan bulananmu untuk melihat diagnosis awal.</p>
              )}
              <Link className="btn primary block" to="/daftar">
                Simpan hasilnya, daftar gratis <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* c. Masalah */}
      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Mengapa banyak orang merasa stagnan</span>
            <h2>Masalahnya sering bukan kurang rajin mencatat</h2>
          </div>
          <div className="pub-grid-3">
            {RESEARCH_FACTS.map((item) => (
              <article key={item.stat} className="card pub-fact-card">
                <b className="pub-stat num">{item.stat}</b>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <a className="pub-source" href={item.href} target="_blank" rel="noopener noreferrer">
                  Sumber: {item.source}
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* d. Cara kerja */}
      <section id="cara-kerja" className="pub-sec pub-sec-alt">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Cara kerja</span>
            <h2>Empat langkah dari angka ke aksi nyata</h2>
          </div>
          <div className="pub-grid-4">
            {STEPS.map((s) => (
              <article key={s.step} className="card pub-step-card">
                <div className="pub-step-top">
                  <span className="pub-step-num num">{s.step}</span>
                  <div className="pub-step-svg">{s.svg}</div>
                </div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* e. Pratinjau dashboard */}
      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Pratinjau dashboard</span>
            <h2>Fokus pada satu hambatan dan aksi minggu ini</h2>
          </div>
          <div className="pub-preview-grid">
            <div className="card dark pub-preview-card">
              <div className="row">
                <span className="label">Contoh · Hambatan utama</span>
                <span className="pub-chip-light">Contoh</span>
              </div>
              <h3 className="card-title big">Batas penghasilan</h3>
              <p>Porsi kebutuhan pokok sudah mendekati total pemasukan. Berhemat saja tidak cukup; fokus berikutnya menaikkan kapasitas penghasilan.</p>
              <dl className="facts">
                <div>
                  <dt>Porsi kebutuhan pokok</dt>
                  <dd className="num">88% pendapatan</dd>
                </div>
                <div>
                  <dt>Surplus maksimum</dt>
                  <dd className="num">Rp 300.000/bulan</dd>
                </div>
                <div>
                  <dt>Dana darurat 2 bulan</dt>
                  <dd className="num">±12 bulan</dd>
                </div>
              </dl>
            </div>

            <div className="card pub-preview-card">
              <div className="row">
                <h3 className="card-title flat">Misi minggu ini</h3>
                <span className="badge">Contoh</span>
              </div>
              <p>Maksimal tiga aksi kecil yang menguji akar masalah tanpa membebani minggu kerjamu.</p>
              <ul className="mini">
                <li className="done">
                  <i>
                    <Check size={12} strokeWidth={3.5} />
                  </i>
                  <span>Periksa 10 lowongan/proyek untuk skill utamamu</span>
                </li>
                <li>
                  <i />
                  <span>Rapikan portofolio satu halaman berisi 3 hasil kerja konkret</span>
                </li>
                <li>
                  <i />
                  <span>Kirim 3 penawaran lewat kanal baru minggu ini</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* f. Untuk siapa */}
      <section className="pub-sec pub-sec-alt">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Untuk siapa</span>
            <h2>Dirancang untuk fase awal membangun kestabilan</h2>
          </div>
          <div className="pub-grid-3">
            {PERSONAS.map((p) => (
              <article key={p.role} className="card pub-persona-card">
                <span className="badge">{p.tag}</span>
                <h3>{p.role}</h3>
                <p>{p.situation}</p>
                <small className="pub-persona-focus">
                  <b>Fokus di Ascent:</b> {p.focus}
                </small>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* g. Keamanan singkat */}
      <section id="keamanan" className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Keamanan & privasi</span>
            <h2>Datamu tetap milikmu, kendali penuh di tanganmu</h2>
          </div>
          <div className="pub-grid-2">
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Lock size={18} />
              </span>
              <h3>Kata sandi dan sesi dilindungi</h3>
              <p>Kata sandimu disimpan dalam bentuk terenkripsi (hash argon2), dan sesi masuk memakai cookie aman yang tidak dapat diakses oleh skrip halaman.</p>
            </div>
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Sparkles size={18} />
              </span>
              <h3>Hanya ringkasan angka ke AI</h3>
              <p>Jika kamu mengaktifkan Pendamping AI, hanya angka ringkasan bulanan, skill, dan jam luang yang dikirim — tanpa nama, email, atau daftar transaksimu.</p>
            </div>
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <ShieldCheck size={18} />
              </span>
              <h3>Ekspor dan hapus kapan saja</h3>
              <p>Kamu bebas mengunduh seluruh datamu dalam format JSON atau menghapus akun beserta seluruh riwayatnya secara permanen langsung dari profil.</p>
            </div>
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Check size={18} />
              </span>
              <h3>Angka dihitung rumus pasti</h3>
              <p>Semua perhitungan arus kas, rasio cicilan, dan hambatan dijalankan oleh kode aplikasi yang konsisten, bukan tebakan AI.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA penutup */}
      <section className="pub-closing">
        <div className="pub-container pub-closing-inner">
          <h2>Siap melihat apa yang sebenarnya menahan keuanganmu?</h2>
          <p>Mulai gratis dan dapatkan diagnosis pertamamu dalam hitungan menit.</p>
          <div className="pub-hero-cta">
            <Link className="pub-cta pub-cta-lg" to="/daftar">
              Mulai gratis <ArrowRight size={18} />
            </Link>
            <Link className="pub-ghost" to="/harga">
              Bandingkan paket
            </Link>
            <Link className="pub-ghost" to="/masuk">
              Sudah punya akun? Masuk
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function StarIcon({ className }: { className: string }) {
  return (
    <svg className={className} width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1.5l2.6 7.9L22.5 12l-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6L12 1.5z" />
    </svg>
  )
}
