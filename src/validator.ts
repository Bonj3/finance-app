// Validator keluaran AI. Deterministik dan tidak bergantung pada server:
// draf dari LLM baru boleh tampil bila lolos semua pemeriksaan di sini.
// Yang gagal dibuang dan diganti versi rule engine untuk hipotesis yang sama.
import type { Hypothesis } from './engine'

export interface Draft {
  id: string
  title: string
  insight: string
  confidence: number
  basis: string[]
  unknowns: string[]
}

export interface Report {
  accepted: number
  adjusted: string[] // id yang tingkat keyakinannya dikembalikan ke angka rule engine
  rejected: { id: string; reason: string }[]
}

/** Keyakinan dari AI hanya boleh bergeser sejauh ini dari angka rule engine. */
export const CONFIDENCE_BAND = 15
const LIMIT = { title: 90, insight: 320, item: 170, items: 3 }
const PROMISE = /\b(pasti|dijamin|jaminan|terbukti|tidak diragukan|akan (naik|meningkat|bertambah|berhasil|kaya|lunas))\b/i
const UNIT: Record<string, number> = { rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6, miliar: 1e9 }

/** Semua angka dalam teks, dalam format Indonesia (2.305.000 · 2,5 juta · 92%). NaN = tidak terbaca. */
export function numbersIn(text: string): number[] {
  const out: number[] = []
  for (const hit of text.matchAll(/(\d[\d.,]*)(?:\s*(rb|ribu|jt|juta|miliar)\b)?/gi)) {
    const raw = hit[1].replace(/[.,]+$/, '')
    let n: number
    if (/^\d{1,3}(\.\d{3})+$/.test(raw)) n = Number(raw.replace(/\./g, ''))
    else if (/^\d+,\d+$/.test(raw)) n = Number(raw.replace(',', '.'))
    else if (/^\d+(\.\d+)?$/.test(raw)) n = Number(raw)
    else n = NaN
    out.push(n * (hit[2] ? UNIT[hit[2].toLowerCase()] : 1))
  }
  return out
}

const known = (x: number, allowed: number[]) =>
  allowed.some((a) => Math.abs(Math.abs(a) - x) <= (Math.abs(a) >= 1000 ? Math.abs(a) * 0.02 : 0.5))

/** Alasan teks ditolak, atau null bila lolos. `ignore` = teks buatan pengguna (mis. nama skill) yang boleh memuat angka. */
export function checkText(text: string, allowed: number[], ignore: string[]): string | null {
  if (PROMISE.test(text)) return 'memakai bahasa janji atau vonis'
  let clean = text.toLowerCase()
  for (const part of ignore) if (part.trim()) clean = clean.split(part.trim().toLowerCase()).join(' ')
  const stray = numbersIn(clean).find((n) => Number.isNaN(n) || !known(n, allowed))
  return stray === undefined ? null : `memuat angka yang tidak ada di datamu (${Number.isNaN(stray) ? 'tidak terbaca' : stray.toLocaleString('id-ID')})`
}

function checkDraft(d: Draft, allowed: number[], ignore: string[]): string | null {
  const texts = [d.title, d.insight, ...d.basis, ...d.unknowns]
  if (texts.some((t) => typeof t !== 'string' || !t.trim())) return 'ada bagian yang kosong'
  if (!d.basis.length) return 'tidak menyebut dasar data'
  if (!d.unknowns.length) return 'tidak menyebut hal yang belum diketahui'
  if (d.basis.length > LIMIT.items || d.unknowns.length > LIMIT.items) return 'butirnya terlalu banyak'
  if (d.title.length > LIMIT.title || d.insight.length > LIMIT.insight) return 'teksnya terlalu panjang'
  if ([...d.basis, ...d.unknowns].some((t) => t.length > LIMIT.item)) return 'teksnya terlalu panjang'
  for (const t of texts) {
    const why = checkText(t, allowed, ignore)
    if (why) return why
  }
  return null
}

export function validateDrafts(
  drafts: Draft[],
  base: Hypothesis[],
  allowed: number[],
  ignore: string[] = []
): { hyps: Hypothesis[]; report: Report } {
  const report: Report = { accepted: 0, adjusted: [], rejected: [] }
  const seen = new Set<string>()
  const byId = new Map<string, Draft>()
  for (const d of drafts) {
    if (!base.some((h) => h.id === d.id)) report.rejected.push({ id: d.id, reason: 'hipotesis di luar daftar rule engine' })
    else if (seen.has(d.id)) report.rejected.push({ id: d.id, reason: 'hipotesis ganda' })
    else byId.set(d.id, d)
    seen.add(d.id)
  }

  const hyps = base.map((h): Hypothesis => {
    const d = byId.get(h.id)
    if (!d) return { ...h, source: 'rule' }
    const why = checkDraft(d, allowed, ignore)
    if (why) {
      report.rejected.push({ id: h.id, reason: why })
      return { ...h, source: 'rule' }
    }
    let confidence = d.confidence
    if (!Number.isInteger(confidence) || Math.abs(confidence - h.confidence) > CONFIDENCE_BAND) {
      confidence = h.confidence
      report.adjusted.push(h.id)
    }
    report.accepted++
    return { id: h.id, title: d.title.trim(), insight: d.insight.trim(), confidence, basis: d.basis, unknowns: d.unknowns, source: 'ai' }
  })
  return { hyps: hyps.sort((a, b) => b.confidence - a.confidence), report }
}
