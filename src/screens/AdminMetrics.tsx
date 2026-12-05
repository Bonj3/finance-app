import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

type Metrics = { users: number; primaryMissionCompletion: { total: number; completed: number; rate: number | null }; actionCompletion: { total: number; completed: number; rate: number | null }; averageScoreChange: number }
const percent = (x: number | null) => x === null ? 'Belum ada data' : `${Math.round(x * 100)}%`

export default function AdminMetricsScreen() {
  const [data, setData] = useState<Metrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    fetch('/api/admin/metrics', { credentials: 'include' }).then(async (res) => {
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(res.status === 403 ? 'Akses halaman ini hanya untuk admin.' : 'Gagal memuat metrik admin.')
      if (live) setData(body)
    }).catch((err) => { if (live) setError(err instanceof Error ? err.message : 'Terjadi gangguan.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])
  return <main className="screen admin-metrics"><Link className="link" to="/app"><ChevronLeft size={16} /> Kembali ke aplikasi</Link><h1 className="title">Metrik penggunaan</h1>{loading ? <p className="card" role="status">Memuat metrik...</p> : error ? <p className="card hint-box warn" role="alert">{error}</p> : data ? <div className="admin-metrics-grid"><article className="card"><span className="label">Pengguna</span><strong>{data.users}</strong></article><article className="card"><span className="label">Misi utama selesai</span><strong>{percent(data.primaryMissionCompletion.rate)}</strong><small>{data.primaryMissionCompletion.completed} dari {data.primaryMissionCompletion.total}</small></article><article className="card"><span className="label">Aksi mingguan selesai</span><strong>{percent(data.actionCompletion.rate)}</strong><small>{data.actionCompletion.completed} dari {data.actionCompletion.total}</small></article><article className="card"><span className="label">Rata-rata perubahan skor</span><strong>{data.averageScoreChange > 0 ? '+' : ''}{data.averageScoreChange.toLocaleString('id-ID', { maximumFractionDigits: 1 })}</strong><small>poin per snapshot setelah snapshot pertama</small></article></div> : <p className="card">Belum ada metrik.</p>}</main>
}
