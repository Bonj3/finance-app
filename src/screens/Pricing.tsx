import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { rp } from '../lib'
import { usePageMeta } from '../meta'
import { PLAN_COMPARISON, PLAN_SPECS, TEST_MODE_LABEL } from '../plans'

const PRICING_FAQS = [
  {
    q: 'Bisakah saya membatalkan langganan kapan saja?',
    a: 'Bisa. Di halaman Langganan dalam aplikasi, tombol "Batalkan langganan" langsung mengembalikan paketmu ke Gratis tanpa biaya penalti.',
  },
  {
    q: 'Apakah harga yang tampil sudah final dan ada pembayaran nyata?',
    a: 'Belum. Harga Plus dan Pro di halaman ini adalah asumsi uji untuk versi localhost (Mode uji — tanpa transaksi nyata). Tidak ada kartu kredit atau penagihan nyata.',
  },
  {
    q: 'Bagaimana nasib data saya jika saya berhenti berlangganan?',
    a: 'Semua catatan transaksi, profil, dan riwayat tetap milikmu. Kamu juga tetap bisa mengekspor seluruh data (JSON) atau menghapus akun kapan saja dari Data & Privasi.',
  },
]

export default function Pricing({ loggedIn = false }: { loggedIn?: boolean }) {
  usePageMeta(
    'Harga & Paket — Ascent',
    'Bandingkan paket Ascent Gratis, Plus, dan Pro. Semua aktivasi berjalan dalam Mode uji — tanpa transaksi nyata.',
    '/harga'
  )

  useEffect(() => {
    if (!loggedIn || typeof fetch !== 'function') return
    void fetch('/api/subscription', { credentials: 'include' }).catch(() => {})
  }, [loggedIn])

  const ctaTo = loggedIn ? '/app/langganan' : '/daftar'

  return (
    <div className="pub-page">
      <section className="pub-page-hero">
        <div className="pub-container">
          <span className="pub-pill">{TEST_MODE_LABEL}</span>
          <h1>Pilih paket sesuai ritme refleksi keuanganmu</h1>
          <p>
            Mulai dari Gratis tanpa batas waktu, atau uji paket Plus dan Pro di localhost. Harga berikut adalah asumsi uji untuk evaluasi produk, bukan penagihan nyata.
          </p>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-pricing-grid">
            {PLAN_SPECS.map((plan) => (
              <article key={plan.id} className={'card pub-plan-card' + (plan.id === 'plus' ? ' is-featured' : '')}>
                <div className="pub-plan-head">
                  <div className="row">
                    <h2>Ascent {plan.name}</h2>
                    {plan.id === 'plus' && <span className="badge">Uji utama</span>}
                    {plan.id !== 'free' && <span className="badge">Mode uji</span>}
                  </div>
                  <p className="pub-plan-price num">
                    <b>{plan.priceIdr === 0 ? 'Rp 0' : rp(plan.priceIdr)}</b>
                    <span>{plan.priceIdr === 0 ? 'selamanya' : '/bulan'}</span>
                  </p>
                  <p>{plan.tagline}</p>
                </div>

                <ul className="perks">
                  {plan.features.map((f) => (
                    <li key={f.label}>
                      <Check size={16} strokeWidth={2.6} aria-hidden="true" />
                      <span>
                        {f.label}{' '}
                        {f.badge && <span className="badge pub-soon-badge">{f.badge}</span>}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pub-plan-cta">
                  <Link className={plan.id === 'plus' ? 'btn primary block' : 'btn secondary block'} to={ctaTo}>
                    {loggedIn
                      ? plan.id === 'free'
                        ? 'Kelola paket di aplikasi'
                        : `Pilih ${plan.name} (mode uji)`
                      : plan.id === 'free'
                        ? 'Mulai gratis'
                        : `Daftar & uji ${plan.name}`}{' '}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <p className="hint-box pub-pricing-note">{TEST_MODE_LABEL}. Tidak ada pembayaran atau penagihan nyata pada versi ini.</p>
        </div>
      </section>

      <section className="pub-sec pub-sec-alt">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Perbandingan fitur</span>
            <h2>Apa yang termasuk di setiap paket</h2>
          </div>
          <div className="card pub-table-wrap">
            <table className="pub-table">
              <thead>
                <tr>
                  <th scope="col">Fitur</th>
                  <th scope="col">Gratis</th>
                  <th scope="col">Plus</th>
                  <th scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARISON.map((row) => (
                  <tr key={row.feature}>
                    <th scope="row">{row.feature}</th>
                    <td className="num">{row.free}</td>
                    <td className="num">{row.plus}</td>
                    <td className="num">
                      {row.proSoon ? <span className="badge">{row.pro}</span> : row.pro}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Pertanyaan umum paket</span>
            <h2>Hal yang sering ditanyakan sebelum mencoba</h2>
          </div>
          <div className="pub-grid-3">
            {PRICING_FAQS.map((item) => (
              <article key={item.q} className="card pub-sec-card">
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </article>
            ))}
          </div>
          <div className="card pub-disclaimer-box">
            <p>Masih ada pertanyaan lain tentang skor atau privasi data?</p>
            <div className="pub-hero-cta">
              <Link className="btn secondary" to="/faq">
                Baca FAQ lengkap
              </Link>
              <Link className="btn primary" to={ctaTo}>
                {loggedIn ? 'Buka Langganan' : 'Mulai gratis'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
