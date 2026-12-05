import { useState } from 'react'
import { ArrowLeft, Download, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Profile, useStore, ymd } from '../lib'
import { deleteAccount, exportAccount } from '../auth'

export default function DataPrivacyScreen() {
  const { s, saveProfile, revokeAi, go } = useStore()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const consent = s.profile.aiConsent

  const setConsent = async (enabled: boolean) => {
    setBusy(true); setError(''); setNotice('')
    if (enabled) {
      const ok = await saveProfile({ aiConsent: true }, { immediate: true })
      if (ok) setNotice('Izin AI aktif. Analisis hanya dikirim saat kamu memintanya.')
      else setError('Izin belum tersimpan. Coba lagi.')
    } else {
      await revokeAi()
      setNotice('Izin AI dicabut.')
    }
    setBusy(false)
  }

  const exportData = async () => {
    setBusy(true); setError(''); setNotice('')
    try {
      const data = await exportAccount()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `ascent-data-${ymd(new Date())}.json`
      link.click()
      URL.revokeObjectURL(url)
      setNotice('File ekspor siap diunduh.')
    } catch { setError('Ekspor gagal. Periksa koneksi lalu coba lagi.') }
    finally { setBusy(false) }
  }

  const remove = async () => {
    setBusy(true); setError('')
    const ok = await deleteAccount()
    if (ok) navigate('/', { replace: true })
    else { setError('Akun belum terhapus. Coba lagi.'); setConfirmDelete(false) }
    setBusy(false)
  }

  return <div className="screen">
    <header className="shell"><button className="back" aria-label="Kembali ke profil" onClick={() => go('profile')}><ArrowLeft size={20} /></button><span className="label">Data akunmu</span></header>
    <h1 className="title">Data & Privasi</h1>
    <div className="privacy-grid">
      <section className="card form"><h2 className="card-title">Data yang disimpan</h2><p>Ascent menyimpan email dan nama akun, profil yang kamu isi, transaksi, snapshot skor, misi, hasil analisis AI, serta catatan aktivitas akun. Jika kamu masuk dengan Google, kami hanya menggunakan dan menyimpan nama, email, serta ID akun Google untuk menautkan akunmu. Tidak ada akses ke Gmail atau Drive.</p><h3 className="card-title flat">Data yang dikirim ke AI (xAI)</h3><p>Hanya saat kamu meminta analisis dan memberi izin: ringkasan angka keuangan agregat, skill dan jam luang, kandidat hipotesis, serta ringkasan hasil eksperimen. Nama, email, daftar transaksi, dan kredensial Google tidak dikirim.</p><p>Skor dan metrik dihitung kode deterministik. AI hanya menafsirkan; keluarannya diperiksa validator.</p><p>File ekspor data tidak menyertakan token OAuth maupun token sesi.</p></section>
      <section className="card form"><div className="row"><div><h2 className="card-title">Izin analisis AI</h2><p>{consent ? 'Izin aktif. Kamu tetap memilih kapan meminta analisis.' : 'Izin nonaktif. Analisis AI tidak dapat dijalankan.'}</p></div><label className="switch-label"><span className="sr-only">Izinkan analisis AI</span><input type="checkbox" role="switch" checked={consent} disabled={busy} onChange={(e) => void setConsent(e.target.checked)} /></label></div><p className="fine left">Kamu bisa mengubah izin ini kapan saja.</p></section>
      <section className="card form"><h2 className="card-title">Ekspor atau hapus</h2><p>Kamu dapat mengunduh salinan data dalam format JSON atau menghapus akun beserta data terkait.</p><button className="btn secondary block" disabled={busy} onClick={() => void exportData()}><Download size={16} /> Ekspor data (JSON)</button>{confirmDelete ? <div className="confirm-delete"><p><b>Hapus akun dan seluruh datanya?</b> Tindakan ini tidak dapat dibatalkan.</p><div className="two"><button className="btn secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Batal</button><button className="btn danger" disabled={busy} onClick={() => void remove()}><Trash2 size={16} /> Ya, hapus akun</button></div></div> : <button className="btn danger-text block" disabled={busy} onClick={() => setConfirmDelete(true)}>Hapus akun dan semua data</button>}</section>
    </div>
    {error && <p className="hint-box warn" role="alert">{error}</p>}{notice && <p className="hint-box" role="status">{notice}</p>}
  </div>
}
