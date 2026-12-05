import { Link } from 'react-router-dom'
import { AlertTriangle, Download, KeyRound, Lock, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { usePageMeta } from '../meta'

export default function Security() {
  usePageMeta(
    'Keamanan & Privasi — Ascent',
    'Penjelasan jujur dan transparan tentang data yang disimpan Ascent, cara kerja sesi & kata sandi, izin AI, hak ekspor/hapus, serta batasannya saat ini.',
    '/keamanan'
  )

  return (
    <div className="pub-page">
      <section className="pub-page-hero">
        <div className="pub-container">
          <span className="pub-pill">Keamanan & Privasi</span>
          <h1>Apa yang disimpan, apa yang dikirim, dan batasannya saat ini</h1>
          <p>
            Halaman ini hanya menjelaskan mekanisme keamanan yang benar-benar ada di kode Ascent hari ini, tanpa klaim berlebih.
          </p>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-grid-2">
            <article className="card pub-sec-card">
              <span className="pub-sec-ico">
                <ShieldCheck size={18} />
              </span>
              <h2>Data apa yang disimpan</h2>
              <p>
                Database Postgres menyimpan akunmu (email huruf kecil, nama panggilan, hash kata sandi), profil keuangan (skill, jam luang, aset, utang, cicilan, estimasi, dan izin AI), status paket langganan uji, transaksi masuk/keluar, misi mingguan, serta hasil analisis AI terakhir bila kamu memakainya.
              </p>
            </article>

            <article className="card pub-sec-card">
              <span className="pub-sec-ico">
                <KeyRound size={18} />
              </span>
              <h2>Masuk dengan Google</h2>
              <p>
                Jika kamu memilih Google, Ascent hanya menggunakan dan menyimpan nama, email, serta ID akun Google untuk menghubungkan akun dan membuat sesi. Ascent tidak meminta akses ke Gmail atau Drive. Menghapus akun juga menghapus tautan Google. Ekspor data tidak menyertakan token OAuth.
              </p>
            </article>

            <article className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Sparkles size={18} />
              </span>
              <h2>Apa yang dikirim ke penyedia AI</h2>
              <p>
                Pendamping AI hanya berjalan jika kamu menyetujui izinnya. Yang dikirim ke penyedia AI (xAI) hanya angka agregat, skill, jam luang, kandidat hipotesis, dan ringkasan hasil eksperimen — tanpa nama, email, ataupun daftar transaksi. Keluaran AI juga diperiksa validator otomatis sebelum tampil.
              </p>
            </article>

            <article className="card pub-sec-card">
              <span className="pub-sec-ico">
                <KeyRound size={18} />
              </span>
              <h2>Cara kerja kata sandi dan sesi</h2>
              <p>
                Kata sandi di-hash memakai algoritma argon2 (argon2id) dengan salt acak sehingga kata sandi aslimu tidak pernah disimpan. Saat masuk, server membuat token sesi acak 32 byte dalam cookie httpOnly (SameSite=Lax, 7 hari), sedangkan database hanya menyimpan hash SHA-256 dari token tersebut. Permintaan masuk dan daftar juga dibatasi rate limit untuk mencegah tebakan berulang.
              </p>
            </article>

            <article className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Lock size={18} />
              </span>
              <h2>Isolasi data di server</h2>
              <p>
                Semua permintaan data di server wajib melewati pemeriksaan sesi aktif terlebih dahulu dan setiap query database disaring memakai ID pengguna dari sesi tersebut, bukan dari input bebas pengguna. Akses publik langsung ke tabel database ditutup tanpa policy terbuka.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="pub-sec pub-sec-alt">
        <div className="pub-container">
          <div className="pub-sec-head">
            <span className="pub-eyebrow">Kendali datamu</span>
            <h2>Hak ekspor dan hapus akun kapan saja</h2>
          </div>
          <div className="pub-grid-2">
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Download size={18} />
              </span>
              <h3>Ekspor seluruh data (JSON)</h3>
              <p>
                Dari layar Data & Privasi di aplikasi, kamu bisa mengunduh salinan seluruh data akunmu (profil, transaksi, misi, snapshot skor, dan riwayat AI) dalam satu file JSON.
              </p>
            </div>
            <div className="card pub-sec-card">
              <span className="pub-sec-ico">
                <Trash2 size={18} />
              </span>
              <h3>Hapus akun secara permanen</h3>
              <p>
                Kamu dapat menghapus akun kapan pun dari layar Data & Privasi. Penghapusan akun akan menghapus baris pengguna beserta seluruh data terkaitnya di semua tabel secara berantai.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="card pub-limits-card">
            <div className="pub-limits-head">
              <span className="pub-sec-ico warn">
                <AlertTriangle size={18} />
              </span>
              <div>
                <span className="pub-eyebrow">Transparansi</span>
                <h2>Batasan keamanan saat ini</h2>
              </div>
            </div>
            <ul className="pub-limits-list">
              <li>Produk ini masih berada pada tahap pengembangan dan uji coba di localhost (termasuk langganan dalam Mode uji — tanpa transaksi nyata); belum menjalani audit keamanan oleh pihak ketiga independen.</li>
              <li>Belum memiliki sertifikasi keamanan eksternal (seperti ISO 27001 atau SOC 2).</li>
              <li>Data finansial di database belum memakai enkripsi tingkat kolom (field-level encryption) dengan kunci terpisah per pengguna.</li>
              <li>Belum tersedia verifikasi email saat mendaftar, alur lupa/reset kata sandi otomatis, autentikasi dua faktor (2FA), ataupun manajemen daftar perangkat yang sedang login.</li>
            </ul>
            <div className="pub-hero-cta">
              <Link className="btn primary" to="/daftar">
                Mulai gratis
              </Link>
              <Link className="btn secondary" to="/faq">
                Baca FAQ
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
