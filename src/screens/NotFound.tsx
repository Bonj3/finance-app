import { Link } from 'react-router-dom'
import { usePageMeta } from '../meta'

export default function NotFound({ loggedIn }: { loggedIn: boolean }) {
  usePageMeta('Halaman tidak ditemukan — Ascent', 'Halaman yang kamu cari tidak tersedia di Ascent.')

  return (
    <section className="pub-sec pub-notfound">
      <div className="pub-container">
        <div className="card empty tall pub-notfound-card">
          <span className="badge">404</span>
          <h1 className="title">Halaman tidak ditemukan</h1>
          <p>Alamat yang kamu buka tidak tersedia atau sudah dipindahkan.</p>
          <div className="pub-hero-cta">
            <Link className="btn primary" to="/">
              Kembali ke beranda
            </Link>
            {loggedIn && (
              <Link className="btn secondary" to="/app">
                Buka aplikasi
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
