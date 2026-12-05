// Rule engine deterministik Ascent.
// Semua angka di sini dihitung dengan rumus tetap (bukan LLM) supaya bisa diuji dan dijelaskan.
import {
  EXPENSE_CATS,
  HypId,
  Mission,
  State,
  Tx,
  Week,
  addMonths,
  catOf,
  mondayOf,
  monthKey,
  pct,
  parseYmd,
  rp,
  uid,
  ymd,
} from './lib'

export interface Metrics {
  hasData: boolean
  basis: string // penjelasan sumber angka
  basisLevel: 0 | 1 | 2 | 3
  basisMonths: number
  income: number
  expense: number
  essential: number
  nonEssential: number
  cashflow: number
  savingsRate: number
  debtPayment: number
  debtRatio: number
  emergencyMonths: number
  netWorth: number
  assets: number
  maxSurplus: number
  monthsToEF: number // bulan menuju dana darurat 2 bulan dengan surplus maksimum
  incomeSources: number
  topNonEssential: { id: string; label: string; amount: number } | null
  recordDays30: number
  currentMonthIncome: number
  currentMonthExpense: number
  currentMonthEssential: number
  currentMonthDays: number
}

export const isEssential = (cat: string) => !!EXPENSE_CATS.find((c) => c.id === cat)?.essential
export function jakartaDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((x) => x.type === type)?.value ?? '00'
  return `${part('year')}-${part('month')}-${part('day')}`
}
export const jakartaDayOfMonth = (now = new Date()) => Number(jakartaDateKey(now).slice(8, 10))
export const formatEmergencyMonths = (months: number) => months > 12
  ? 'lebih dari 12 bulan'
  : `${months.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bulan`

export function groupByMonth(txs: Tx[]) {
  const m = new Map<string, Tx[]>()
  for (const t of txs) {
    const k = t.date.slice(0, 7)
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(t)
  }
  return m
}

export function sumMonth(txs: Tx[] = []) {
  let income = 0
  let expense = 0
  for (const t of txs) t.type === 'income' ? (income += t.amount) : (expense += t.amount)
  return { income, expense }
}

export function computeMetrics(s: State, now = new Date()): Metrics {
  const p = s.profile
  const cur = jakartaDateKey(now).slice(0, 7)
  const byMonth = groupByMonth(s.txs)
  const current = byMonth.get(cur) ?? []
  const currentMonthIncome = current.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0)
  const currentMonthExpense = current.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0)
  const currentMonthEssential = current.filter((t) => t.type === 'expense' && isEssential(t.category)).reduce((sum, t) => sum + t.amount, 0)
  const currentMonthDays = new Set(current.map((t) => t.date)).size
  // Hanya bulan kalender yang sudah selesai dan tercatat pada setidaknya 14 hari.
  const completed = [...byMonth.keys()].filter((k) => k < cur).sort().filter((k) => {
    const days = new Set((byMonth.get(k) ?? []).map((t) => t.date)).size
    return days >= 14
  }).slice(-3)

  let income = 0, expense = 0, essentialFromHistory = 0, debtTx = 0
  const nonEss: Record<string, number> = {}
  const sources = new Set<string>()
  for (const k of completed) for (const t of byMonth.get(k) ?? []) {
    if (t.type === 'income') { income += t.amount; sources.add(t.category) }
    else {
      expense += t.amount
      if (isEssential(t.category)) essentialFromHistory += t.amount
      else nonEss[t.category] = (nonEss[t.category] ?? 0) + t.amount
      if (t.category === 'cicilan') debtTx += t.amount
    }
  }
  const n = completed.length || 1
  income = completed.length ? income / n : p.estIncome
  expense = completed.length ? expense / n : p.estEssential
  let essential = completed.length ? essentialFromHistory / n : p.estEssential
  essential = Math.max(essential, currentMonthEssential)
  // Memastikan kebutuhan pokok yang terkumpul saat ini juga tercermin dalam arus kas baseline.
  expense = Math.max(expense, essential)
  debtTx = completed.length ? debtTx / n : p.debtPayment
  for (const key of Object.keys(nonEss)) nonEss[key] /= n

  const basisLevel: Metrics['basisLevel'] = completed.length >= 3 ? 3 : completed.length > 0 ? 2 : current.length ? 1 : 0
  const basisMonths = completed.length
  const basis = basisLevel >= 2 ? `Berdasarkan ${basisMonths} bulan catatan` : basisLevel === 1 ? 'Perkiraan dengan transaksi bulan ini terkumpul sejauh ini' : 'Perkiraan dari profil'
  const hasData = s.txs.length > 0 || p.estIncome > 0 || p.estEssential > 0
  const top = Object.entries(nonEss).sort((a, b) => b[1] - a[1])[0]
  const debtPayment = debtTx
  const cashflow = income - expense
  const maxSurplus = income - essential
  const efGap = Math.max(0, essential * 2 - p.assets)
  const since = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29))

  return {
    hasData,
    basis,
    basisLevel,
    basisMonths,
    income,
    expense,
    essential,
    nonEssential: expense - essential,
    cashflow,
    savingsRate: income > 0 ? cashflow / income : 0,
    debtPayment,
    debtRatio: income > 0 ? debtPayment / income : 0,
    emergencyMonths: essential > 0 ? p.assets / essential : 0,
    netWorth: p.assets - p.debts,
    assets: p.assets,
    maxSurplus,
    monthsToEF: efGap === 0 ? 0 : maxSurplus > 0 ? efGap / maxSurplus : Infinity,
    incomeSources: sources.size,
    topNonEssential: top ? { id: top[0], label: catOf(top[0]).label, amount: top[1] } : null,
    recordDays30: new Set(s.txs.filter((t) => t.date >= since).map((t) => t.date)).size,
    currentMonthIncome,
    currentMonthExpense,
    currentMonthEssential,
    currentMonthDays,
  }
}

// ---------- deteksi bottleneck ----------
export type BottleneckId = 'income_ceiling' | 'negative_cashflow' | 'debt' | 'leak' | 'emergency' | 'healthy'
export interface Bottleneck {
  id: BottleneckId
  title: string
  note: string // satu kalimat kesimpulan
  headline: string // judul bahasa sehari-hari untuk Beranda
  plain: string // penjelasan tanpa istilah keuangan untuk Beranda
  facts: [label: string, value: string][] // angka kunci, maksimal tiga
  severity: number // 0..1
}

export function detectBottlenecks(m: Metrics): Bottleneck[] {
  if (!m.hasData || m.income <= 0) return []
  const out: Bottleneck[] = []
  const essShare = m.essential / m.income

  if (essShare >= 0.8 || m.monthsToEF > 12) {
    const eta = Number.isFinite(m.monthsToEF) ? `±${Math.ceil(m.monthsToEF)} bulan` : 'tidak tercapai'
    out.push({
      id: 'income_ceiling',
      title: 'Batas penghasilan',
      headline: m.maxSurplus > 0 ? 'Pemasukanmu hampir habis untuk kebutuhan' : 'Pemasukanmu belum menutup kebutuhan',
      plain:
        m.maxSurplus > 0
          ? `Dari tiap Rp 100 yang masuk, Rp ${Math.round(essShare * 100)} terpakai untuk kebutuhan.`
          : 'Kebutuhan sebulan lebih besar dari uang yang masuk.',
      note:
        m.maxSurplus > 0
          ? 'Berhemat saja tidak cukup. Hambatannya ada di kemampuan menghasilkan.'
          : 'Tidak ada ruang untuk dihemat. Hambatannya ada di kemampuan menghasilkan.',
      facts:
        m.maxSurplus > 0
          ? [
              ['Porsi kebutuhan pokok', `${pct(essShare)} pendapatan`],
              ['Surplus maksimum', `${rp(m.maxSurplus)}/bulan`],
              ['Dana darurat 2 bulan', eta],
            ]
          : [
              ['Kebutuhan pokok', `${rp(m.essential)}/bulan`],
              ['Pendapatan', `${rp(m.income)}/bulan`],
            ],
      severity: m.maxSurplus <= 0 ? 0.95 : 0.78,
    })
  }
  if (m.cashflow < 0 && m.maxSurplus > 0)
    out.push({
      id: 'negative_cashflow',
      title: 'Arus kas negatif',
      headline: 'Uang keluar lebih banyak dari uang masuk',
      plain: `Tiap bulan kamu minus sekitar ${rp(-m.cashflow)}, terutama dari belanja keinginan.`,
      note: 'Kebutuhan pokok masih tertutup. Selisihnya berasal dari pengeluaran non-pokok.',
      facts: [
        ['Defisit', `${rp(-m.cashflow)}/bulan`],
        ['Pengeluaran non-pokok', `${rp(m.nonEssential)}/bulan`],
      ],
      severity: 0.85,
    })
  if (m.debtRatio > 0.3)
    out.push({
      id: 'debt',
      title: 'Beban cicilan',
      headline: 'Cicilanmu terlalu besar',
      plain: `Dari tiap Rp 100 yang masuk, Rp ${Math.round(m.debtRatio * 100)} habis untuk cicilan. Amannya Rp 30.`,
      note: 'Cicilan melewati batas wajar, umumnya 30% dari pendapatan.',
      facts: [
        ['Cicilan', `${rp(m.debtPayment)}/bulan`],
        ['Porsi cicilan', `${pct(m.debtRatio)} pendapatan`],
      ],
      severity: Math.min(0.9, 0.5 + m.debtRatio),
    })
  if (m.nonEssential / m.income > 0.3 && m.savingsRate < 0.1)
    out.push({
      id: 'leak',
      title: 'Kebocoran pengeluaran',
      headline: 'Banyak uang keluar untuk keinginan',
      plain: `Dari tiap Rp 100 yang masuk, Rp ${Math.round((m.nonEssential / m.income) * 100)} dipakai untuk keinginan.`,
      note: 'Pengeluaran non-pokok besar, sementara yang tersisa untuk ditabung kecil.',
      facts: [
        ['Pengeluaran non-pokok', `${pct(m.nonEssential / m.income)} pendapatan`],
        ['Tersisa', `${pct(Math.max(0, m.savingsRate))} pendapatan`],
      ],
      severity: 0.6,
    })
  if (m.emergencyMonths < 3)
    out.push({
      id: 'emergency',
      title: 'Dana darurat tipis',
      headline: 'Tabungan daruratmu masih tipis',
      plain: `Tabunganmu cukup untuk ${m.emergencyMonths.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bulan. Amannya 2 bulan.`,
      note: 'Tabungan belum cukup menutup kebutuhan pokok bila pendapatan terhenti.',
      facts: [
        ['Tabungan menutup', `${m.emergencyMonths.toLocaleString('id-ID', { maximumFractionDigits: 1 })} bulan`],
        ['Target awal', '2–3 bulan'],
      ],
      severity: 0.4,
    })
  if (!out.length)
    out.push({
      id: 'healthy',
      title: 'Tidak ada hambatan besar',
      headline: 'Keuanganmu sedang sehat',
      plain: 'Belum ada masalah besar. Tetap rajin mencatat.',
      facts: [],
      note: 'Metrik dasar berada di batas wajar. Fokus berikutnya: menaikkan kapasitas penghasilan dan menjaga konsistensi.',
      severity: 0,
    })
  return out.sort((a, b) => b.severity - a.severity)
}

// ---------- hipotesis akar masalah ----------
export interface Hypothesis {
  id: HypId
  title: string
  confidence: number // 5..95
  basis: string[] // dasar data
  unknowns: string[] // hal yang belum diketahui
  insight?: string // penjelasan dari pendamping AI (hanya bila lolos validator)
  source?: 'ai' | 'rule'
}
export const confLabel = (c: number) => (c >= 65 ? 'Tinggi' : c >= 40 ? 'Sedang' : 'Rendah')

export function buildHypotheses(s: State, m: Metrics, primary?: Bottleneck, now = new Date()): Hypothesis[] {
  if (!primary) return []
  const p = s.profile
  const earning = primary.id === 'income_ceiling' || primary.id === 'healthy' || primary.id === 'emergency'
  const k = earning ? 1 : 0.6 // hipotesis penghasilan kurang relevan bila masalah utamanya pengeluaran/utang
  const list: Hypothesis[] = []
  const skill = p.skill.trim() || 'keterampilanmu'

  list.push({
    id: 'skill',
    title: `Keterampilan "${skill}" kurang diminati pasar`,
    confidence: k * { low: 72, unknown: 46, mid: 34, high: 16 }[p.skillDemand],
    basis: [
      { low: 'Kamu menilai permintaan pasar untuk skill ini rendah.', mid: 'Kamu menilai permintaan pasar untuk skill ini sedang.', high: 'Kamu menilai permintaan pasar untuk skill ini tinggi.', unknown: 'Permintaan pasar untuk skill ini belum pernah kamu periksa.' }[p.skillDemand],
      `Pendapatan rata-rata ${rp(m.income)}/bulan.`,
    ],
    unknowns: ['Jumlah lowongan/proyek nyata yang meminta skill ini.', 'Kisaran bayaran pasar untuk levelmu.'],
  })
  list.push({
    id: 'access',
    title: 'Akses ke peluang penghasilan terbatas',
    confidence: k * (m.incomeSources <= 1 ? 56 : m.incomeSources === 2 ? 36 : 20),
    basis: [
      m.incomeSources <= 1 ? 'Pendapatan tercatat hanya dari satu sumber.' : `Pendapatan tercatat dari ${m.incomeSources} sumber.`,
      'Skill bisa relevan tetapi belum sampai ke orang yang membutuhkannya.',
    ],
    unknowns: ['Berapa penawaran/lamaran yang kamu kirim sebulan terakhir.', 'Kanal mana yang sudah kamu coba.'],
  })
  list.push({
    id: 'time',
    title: 'Waktu untuk menambah penghasilan tidak cukup',
    confidence: k * (p.hoursPerWeek < 3 ? 68 : p.hoursPerWeek < 6 ? 48 : p.hoursPerWeek < 10 ? 28 : 14),
    basis: [`Kamu punya sekitar ${p.hoursPerWeek} jam luang per minggu.`],
    unknowns: ['Ke mana waktu luangmu sebenarnya terpakai.', 'Apakah jam itu benar-benar bisa dipakai fokus.'],
  })

  const done = s.history.flatMap((w) => w.missions)
  const rate = done.length ? done.filter((x) => x.done).length / done.length : null
  const accountCreatedAt = s.accountCreatedAt ? Date.parse(s.accountCreatedAt) : Number.NaN
  const accountOldEnough = Number.isFinite(accountCreatedAt) && now.getTime() - accountCreatedAt >= 7 * 24 * 60 * 60 * 1000
  if (accountOldEnough && s.txs.length > 0) {
    let habit = m.recordDays30 < 8 ? 58 : m.recordDays30 < 15 ? 38 : 18
    if (rate !== null) habit += rate < 0.5 ? 14 : -8
    list.push({
      id: 'habit',
      title: 'Kebiasaan belum konsisten',
      confidence: habit,
      basis: [
        `Kamu mencatat transaksi pada ${m.recordDays30} dari 30 hari terakhir.`,
        ...(rate !== null ? [`Penyelesaian misi sebelumnya ${pct(rate)}.`] : []),
      ],
      unknowns: ['Apakah ada transaksi tunai/QRIS yang tidak tercatat.'],
    })
  }

  if (m.topNonEssential && m.income > 0) {
    const share = m.nonEssential / m.income
    list.push({
      id: 'leak',
      title: `Pengeluaran ${m.topNonEssential.label.toLowerCase()} menggerus surplus`,
      confidence: (earning ? 0.6 : 1) * Math.min(85, 15 + share * 180),
      basis: [
        `${m.topNonEssential.label}: ${rp(m.topNonEssential.amount)}/bulan.`,
        `Total non-pokok ${pct(share)} dari pendapatan.`,
      ],
      unknowns: ['Mana dari pengeluaran ini yang sebenarnya penting bagimu.'],
    })
  }
  if (m.debtPayment > 0)
    list.push({
      id: 'debt',
      title: 'Cicilan menekan ruang gerak',
      confidence: Math.min(88, 10 + m.debtRatio * 190),
      basis: [`Cicilan ${rp(m.debtPayment)}/bulan = ${pct(m.debtRatio)} pendapatan.`, `Sisa utang tercatat ${rp(p.debts)}.`],
      unknowns: ['Bunga dan tenor tiap utang.'],
    })

  for (const h of list)
    h.confidence = Math.round(Math.max(5, Math.min(95, h.confidence + (s.evidence[h.id] ?? 0))))
  return list.sort((a, b) => b.confidence - a.confidence)
}

// ---------- misi mingguan (maksimal 3 aksi) ----------
type Tpl = { title: string; detail: string }
function templates(s: State, m: Metrics): Record<HypId, { experiment: Tpl; build: Tpl }> {
  const skill = s.profile.skill.trim() || 'skill utamamu'
  const top = m.topNonEssential
  const cap = top ? Math.round((top.amount * 0.7) / 4 / 5000) * 5000 : 0
  return {
    skill: {
      experiment: { title: `Periksa 10 lowongan/proyek untuk "${skill}"`, detail: 'Hitung berapa yang benar-benar meminta skill ini dan catat kisaran bayarannya. Kurang dari 3 yang cocok = hipotesis menguat.' },
      build: { title: 'Pilih 1 skill pendamping & belajar 2 jam', detail: 'Ambil skill yang paling sering muncul di lowongan yang kamu periksa, lalu selesaikan satu materi dasar.' },
    },
    access: {
      experiment: { title: 'Kirim 3 penawaran lewat kanal baru', detail: 'Coba kanal yang belum pernah kamu pakai (grup komunitas, platform freelance, kenalan). Ada balasan = aksesnya memang jadi kunci.' },
      build: { title: 'Rapikan portofolio/CV satu halaman', detail: 'Tulis 3 hasil kerja paling konkret beserta angkanya. Simpan sebagai tautan yang siap dikirim.' },
    },
    time: {
      experiment: { title: 'Catat penggunaan waktu selama 3 hari', detail: 'Tulis per blok 1 jam. Bila ditemukan ≥5 jam yang bisa dialihkan, masalahnya bukan kekurangan waktu.' },
      build: { title: 'Kunci 2 sesi × 60 menit minggu ini', detail: 'Jadwalkan di kalender untuk satu aktivitas penambah penghasilan, tanpa ponsel.' },
    },
    habit: {
      experiment: { title: 'Catat semua transaksi 7 hari berturut-turut', detail: 'Termasuk tunai dan QRIS kecil. Kalau putus di tengah, catat di hari keberapa dan kenapa.' },
      build: { title: 'Pasang pengingat harian pukul 21.00', detail: 'Dua menit tiap malam untuk mencatat transaksi hari itu.' },
    },
    leak: {
      experiment: { title: top ? `Batasi ${top.label.toLowerCase()} ke ${rp(cap)} minggu ini` : 'Tetapkan batas belanja non-pokok minggu ini', detail: 'Lihat apakah batas ini terasa menyiksa atau biasa saja. Biasa saja = pengeluaran ini memang bisa dipangkas.' },
      build: { title: 'Tinjau langganan & pengeluaran berulang', detail: 'Daftar semua yang terpotong otomatis. Hentikan satu yang tidak dipakai sebulan terakhir.' },
    },
    debt: {
      experiment: { title: 'Daftar semua utang beserta bunganya', detail: 'Tulis sisa pokok, bunga, dan tenor. Urutkan dari bunga tertinggi untuk melihat mana yang paling membebani.' },
      build: { title: 'Susun urutan pelunasan', detail: 'Bayar minimum di semua utang, arahkan sisa dana ke bunga tertinggi lebih dulu.' },
    },
  }
}

export function generateWeek(s: State, hyps: Hypothesis[], m: Metrics, now = new Date()): Week {
  const t = templates(s, m)
  const [a, b] = hyps
  const flip = s.history.length % 2 === 1 // selang-seling agar misi tidak berulang persis
  const picks: [Hypothesis | undefined, 'experiment' | 'build'][] = [
    [a, 'experiment'],
    [a, 'build'],
    [b, flip ? 'build' : 'experiment'],
  ]
  const missions: Mission[] = picks
    .filter((x): x is [Hypothesis, 'experiment' | 'build'] => !!x[0])
    .map(([h, kind]) => ({ id: uid(), hypId: h.id, kind, ...t[h.id][kind], done: false }))
  return { start: mondayOf(now), missions }
}

// Reassessment: hasil eksperimen menggeser tingkat keyakinan hipotesis terkait.
export function reassess(s: State): State {
  if (!s.week) return s
  const evidence = { ...s.evidence }
  for (const x of s.week.missions) {
    if (x.kind !== 'experiment' || !x.done) continue
    const delta = x.result === 'support' ? 12 : x.result === 'against' ? -18 : 0
    evidence[x.hypId] = Math.max(-40, Math.min(30, (evidence[x.hypId] ?? 0) + delta))
  }
  return { ...s, evidence, history: [...s.history, s.week], week: null }
}

export function monthlySeries(txs: Tx[], count: number, now = new Date()) {
  const by = groupByMonth(txs)
  const jakartaNow = parseYmd(jakartaDateKey(now))
  return Array.from({ length: count }, (_, i) => {
    const key = monthKey(addMonths(jakartaNow, i - count + 1))
    return { key, ...sumMonth(by.get(key)) }
  })
}
