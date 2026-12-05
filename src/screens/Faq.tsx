import { KeyboardEvent, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { usePageMeta } from '../meta'

const FAQS = [
  {
    q: 'Apakah Ascent gratis atau berbayar?',
    a: 'Paket Gratis mencakup pencatatan transaksi, metrik dasar, 1 diagnosis penuh per bulan, 1 lintasan misi aktif, dan 1 dugaan penyebab teratas. Paket Plus (Rp 25.000/bulan) dan Pro (Rp 59.000/bulan) berjalan dalam Mode uji — tanpa transaksi nyata; detail lengkap ada di halaman Harga.',
  },
  {
    q: 'Apakah Ascent terhubung langsung ke rekening bank atau e-wallet saya?',
    a: 'Tidak. Kamu tidak perlu menghubungkan rekening bank atau memasukkan PIN perbankan. Kamu cukup mencatat transaksi secara manual atau memulai dengan angka estimasi bulanan.',
  },
  {
    q: 'Apakah skor dan angka di Ascent dihitung oleh AI?',
    a: 'Tidak. Seluruh perhitungan arus kas, rasio kebutuhan, cicilan, dana darurat, dan skor 6 dimensi dijalankan oleh rumus deterministik di kode aplikasi. AI hanya membantu menafsirkan angka menjadi kalimat yang lebih personal jika kamu mengizinkannya.',
  },
  {
    q: 'Data apa saja yang dikirim saat saya memakai Pendamping AI?',
    a: 'Hanya ringkasan angka agregat bulanan, nama keterampilan, perkiraan permintaan skill, jam luang per minggu, kandidat hipotesis, dan ringkasan hasil eksperimen. Nama, email, dan daftar transaksi rincianmu tidak ikut dikirim.',
  },
  {
    q: 'Bagaimana kalau AI memberikan angka yang mengarang atau menjanjikan hasil?',
    a: 'Setiap keluaran AI melewati validator otomatis di aplikasi sebelum tampil. Jika ada angka di luar datamu atau kalimat yang menjanjikan hasil pasti, bagian itu ditolak dan diganti dugaan awal berdasarkan aturan.',
  },
  {
    q: 'Apa bedanya hambatan utama dengan misi mingguan?',
    a: 'Hambatan utama menunjukkan titik paling menahan keuanganmu saat ini (misalnya porsi kebutuhan pokok terlalu tinggi atau kebocoran non-pokok). Misi mingguan berisi maksimal tiga aksi kecil untuk menguji dugaan penyebabnya dalam seminggu.',
  },
  {
    q: 'Apakah Ascent memberikan nasihat investasi atau rekomendasi produk pinjaman?',
    a: 'Tidak. Ascent adalah alat bantu refleksi keuangan pribadi dan kebiasaan kerja/pengeluaran, bukan nasihat keuangan resmi, serta tidak menjual atau merekomendasikan produk keuangan apa pun.',
  },
  {
    q: 'Bisakah saya mengekspor atau menghapus semua data saya?',
    a: 'Bisa. Di halaman Profil dalam aplikasi, tersedia tombol "Ekspor data (JSON)" untuk mengunduh seluruh datamu dan tombol "Hapus akun dan semua data" untuk menghapus akun beserta semua catatannya secara permanen.',
  },
  {
    q: 'Mengapa tombol "Coba akun demo" memberi peringatan agar tidak menyimpan data pribadi?',
    a: 'Karena akun demo memakai email dan kata sandi publik yang dapat diakses siapa saja saat menguji aplikasi. Gunakan akun pribadimu lewat halaman Daftar bila ingin mencatat data keuanganmu sendiri.',
  },
]

export default function Faq() {
  usePageMeta(
    'FAQ — Pertanyaan Umum Ascent',
    'Jawaban lengkap tentang cara kerja Ascent, skor deterministik, keamanan data, Pendamping AI, serta ekspor/hapus akun.',
    '/faq'
  )

  const [openIdx, setOpenIdx] = useState<number | null>(0)
  const baseId = useId()
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])

  const onHeaderKeyDown = (i: number, e: KeyboardEvent<HTMLButtonElement>) => {
    let next: number | null = null
    if (e.key === 'ArrowDown') next = (i + 1) % FAQS.length
    else if (e.key === 'ArrowUp') next = (i - 1 + FAQS.length) % FAQS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = FAQS.length - 1
    if (next !== null) {
      e.preventDefault()
      btnRefs.current[next]?.focus()
    }
  }

  return (
    <div className="pub-page">
      <section className="pub-page-hero">
        <div className="pub-container">
          <span className="pub-pill">FAQ</span>
          <h1>Pertanyaan yang sering ditanyakan</h1>
          <p>Jawaban singkat seputar cara kerja, privasi data, dan batasan Ascent.</p>
        </div>
      </section>

      <section className="pub-sec">
        <div className="pub-container">
          <div className="pub-faq-list">
            {FAQS.map((item, i) => {
              const open = openIdx === i
              const btnId = `${baseId}-btn-${i}`
              const panelId = `${baseId}-panel-${i}`
              return (
                <div key={item.q} className={'card pub-faq-item' + (open ? ' is-open' : '')}>
                  <h3>
                    <button
                      ref={(el) => {
                        btnRefs.current[i] = el
                      }}
                      id={btnId}
                      type="button"
                      className="pub-faq-btn"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setOpenIdx(open ? null : i)}
                      onKeyDown={(e) => onHeaderKeyDown(i, e)}
                    >
                      <span>{item.q}</span>
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                  </h3>
                  <div id={panelId} role="region" aria-labelledby={btnId} hidden={!open} className="pub-faq-panel">
                    <p>{item.a}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="card pub-disclaimer-box">
            <p>Masih ingin melihat detail cara perhitungan atau keamanannya?</p>
            <div className="pub-hero-cta">
              <Link className="btn secondary" to="/cara-kerja">
                Lihat cara kerja
              </Link>
              <Link className="btn secondary" to="/keamanan">
                Lihat keamanan
              </Link>
              <Link className="btn secondary" to="/harga">
                Lihat harga paket
              </Link>
              <Link className="btn primary" to="/daftar">
                Mulai gratis
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
