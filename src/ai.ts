// Pendamping AI: menyusun ringkasan data untuk LLM, memanggil server, lalu memvalidasi hasilnya.
// Yang dikirim hanya angka agregat, skill, dan jam luang. Nama, email, dan daftar transaksi tidak ikut.
import { AiResult, HypId, State } from './lib'
import { Bottleneck, Hypothesis, Metrics, buildHypotheses } from './engine'
import { Draft, checkText, validateDrafts } from './validator'

const round = (n: number) => Math.round(n)
const pct100 = (x: number) => Math.round(x * 100)

function context(s: State, m: Metrics, primary: Bottleneck, base: Hypothesis[]) {
  const p = s.profile
  const done = s.history.flatMap((w) => w.missions)
  const completion = done.length ? done.filter((x) => x.done).length / done.length : null
  const essShare = m.income > 0 ? m.essential / m.income : 0
  const nonShare = m.income > 0 ? m.nonEssential / m.income : 0
  const toEF = Number.isFinite(m.monthsToEF) ? Math.ceil(m.monthsToEF) : null
  const emergency = Math.round(m.emergencyMonths * 10) / 10

  const payload = {
    bottleneck: { id: primary.id, title: primary.title },
    metrics: {
      basis: m.basis,
      income: round(m.income),
      expense: round(m.expense),
      essential: round(m.essential),
      nonEssential: round(m.nonEssential),
      cashflow: round(m.cashflow),
      maxSurplus: round(m.maxSurplus),
      savingsRatePct: pct100(m.savingsRate),
      essentialSharePct: pct100(essShare),
      nonEssentialSharePct: pct100(nonShare),
      debtPayment: round(m.debtPayment),
      debtRatioPct: pct100(m.debtRatio),
      debts: round(p.debts),
      assets: round(p.assets),
      netWorth: round(m.netWorth),
      emergencyMonths: emergency,
      monthsToEmergencyFund: toEF,
      incomeSources: m.incomeSources,
      topNonEssential: m.topNonEssential ? { label: m.topNonEssential.label, amount: round(m.topNonEssential.amount) } : null,
      recordDays30: m.recordDays30,
    },
    profile: { skill: p.skill.trim(), skillDemand: p.skillDemand, hoursPerWeek: p.hoursPerWeek },
    missions: {
      completionPct: completion === null ? null : pct100(completion),
      results: done.filter((x) => x.kind === 'experiment' && x.result).map((x) => ({ hypId: x.hypId, result: x.result! })),
    },
    candidates: base.map((h) => ({ id: h.id, title: h.title, confidence: h.confidence, basis: h.basis, unknowns: h.unknowns })),
  }

  const mt = payload.metrics
  // Angka yang boleh muncul di keluaran AI: metrik, ambang baku, dan keyakinan kandidat.
  const allowed = [
    mt.income, mt.expense, mt.essential, mt.nonEssential, mt.cashflow, mt.maxSurplus, mt.savingsRatePct,
    mt.essentialSharePct, mt.nonEssentialSharePct, mt.debtPayment, mt.debtRatioPct, mt.debts, mt.assets,
    mt.netWorth, mt.emergencyMonths, mt.incomeSources, mt.recordDays30, p.hoursPerWeek,
    ...(toEF === null ? [] : [toEF]),
    ...(mt.topNonEssential ? [mt.topNonEssential.amount] : []),
    ...(payload.missions.completionPct === null ? [] : [payload.missions.completionPct]),
    ...base.map((h) => h.confidence),
    0, 1, 2, 3, 7, 10, 20, 30, 80, 100,
  ]
  const ignore = [p.skill, m.topNonEssential?.label ?? '']
  return { payload, allowed, ignore, sig: hash(JSON.stringify(payload)) }
}

function hash(text: string) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

/** Hipotesis yang berlaku: hasil AI yang lolos validator selama datanya belum berubah, selain itu rule engine. */
export function currentHypotheses(s: State, m: Metrics, primary?: Bottleneck) {
  const base = buildHypotheses(s, m, primary)
  if (!primary || !s.ai) return { hyps: base, ai: null, stale: false }
  const fresh = s.ai.sig === context(s, m, primary, base).sig
  return fresh ? { hyps: s.ai.hyps, ai: s.ai, stale: false } : { hyps: base, ai: null, stale: true }
}

export type AiErrorCode = 'no_key' | 'auth' | 'rate' | 'refusal' | 'network' | 'upstream' | 'bad_request' | 'offline' | 'consent' | 'plan_required'
export class AiError extends Error {
  constructor(public code: AiErrorCode) {
    super(code)
  }
}
export const AI_ERRORS: Record<AiErrorCode, string> = {
  no_key: 'Server belum punya kunci API. Isi XAI_API_KEY di file .env.local, lalu jalankan ulang servernya.',
  auth: 'Kunci API ditolak. Periksa XAI_API_KEY di .env.local.',
  rate: 'Layanan AI sedang penuh. Coba lagi sebentar lagi.',
  refusal: 'AI belum bisa menyusun analisis untuk data ini. Dugaan awal berdasarkan aturan tetap tersedia.',
  network: 'Server tidak bisa menghubungi layanan AI. Periksa koneksi internet.',
  upstream: 'Layanan AI bermasalah. Coba lagi nanti.',
  bad_request: 'Data yang dikirim tidak diterima server.',
  offline: 'Server analisis tidak terjangkau. Fitur ini butuh aplikasi dijalankan lewat npm run dev atau npm run preview.',
  consent: 'Izin analisis AI belum aktif. Setujui permintaan atau aktifkan lewat Data & Privasi.',
  plan_required: 'Pendamping AI tersedia di paket Plus dan Pro.',
}

export async function runAi(s: State, m: Metrics, primary: Bottleneck): Promise<AiResult> {
  const base = buildHypotheses(s, m, primary)
  const { payload, allowed, ignore, sig } = context(s, m, primary, base)

  let res: Response
  try {
    res = await fetch('/api/hypotheses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  } catch {
    throw new AiError('offline')
  }
  const body = await res.json().catch(() => null)
  if (!res.ok || !body || !Array.isArray(body.hypotheses)) {
    const code = body?.error === 'consent_required' ? 'consent' : body?.error as AiErrorCode | undefined
    throw new AiError(code && code in AI_ERRORS ? code : res.status === 404 ? 'offline' : 'upstream')
  }

  const { hyps, report } = validateDrafts(body.hypotheses as Draft[], base, allowed, ignore)
  const note = typeof body.note === 'string' && body.note.length <= 400 && !checkText(body.note, allowed, ignore) ? body.note.trim() : ''
  return { sig, at: new Date().toISOString(), model: String(body.model ?? ''), note, hyps, report }
}

export const HYP_LABEL: Record<HypId, string> = {
  skill: 'keterampilan',
  access: 'akses peluang',
  time: 'waktu',
  habit: 'kebiasaan',
  leak: 'pengeluaran',
  debt: 'cicilan',
}
export const reportLine = (r: AiResult['report']) =>
  [
    `${r.accepted} lolos validator`,
    r.rejected.length ? `${r.rejected.length} ditolak` : '',
    r.adjusted.length ? `${r.adjusted.length} keyakinan dikoreksi` : '',
  ]
    .filter(Boolean)
    .join(' · ')
