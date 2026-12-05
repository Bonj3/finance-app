import { describe, expect, it, vi } from 'vitest'
import { handle } from '../server/hypotheses'

const payload = {
  bottleneck: { id: 'debt', title: 'Cicilan tinggi' },
  metrics: {
    basis: 'Rata-rata 1 bulan penuh terakhir', income: 1000, expense: 800, essential: 500, nonEssential: 300,
    cashflow: 200, maxSurplus: 500, savingsRatePct: 20, essentialSharePct: 50, nonEssentialSharePct: 30,
    debtPayment: 350, debtRatioPct: 35, debts: 1000, assets: 200, netWorth: -800, emergencyMonths: 0.4,
    monthsToEmergencyFund: 2, incomeSources: 1, topNonEssential: { label: 'Hiburan', amount: 300 }, recordDays30: 12,
  },
  profile: { skill: 'Desain', skillDemand: 'mid', hoursPerWeek: 5 },
  missions: { completionPct: null, results: [] },
  candidates: [{ id: 'debt', title: 'Cicilan menekan ruang gerak', confidence: 60, basis: ['Cicilan 35%.'], unknowns: ['Bunga utang.'] }],
}
const validOutput = { note: 'Ada beberapa hal yang patut kamu periksa.', hypotheses: [{ id: 'debt', title: 'Cicilan menekan ruang gerak', insight: 'Porsi cicilanmu cukup tinggi.', confidence: 60, basis: ['Cicilan 35%.'], unknowns: ['Bunga utang.'] }] }
const response = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('server/hypotheses xAI transport', () => {
  it('mengembalikan hasil validasi Output dan model dari respons', async () => {
    const sent: RequestInit[] = []
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => { sent.push(init ?? {}); return response(200, { choices: [{ message: { content: JSON.stringify(validOutput) } }], model: 'grok-test' }) })
    const result = await handle(payload, 'test-key', fetchMock as unknown as typeof fetch)
    expect(result.status).toBe(200)
    expect(result.json).toMatchObject({ ...validOutput, model: 'grok-test' })
    const request = JSON.parse(String(sent[0].body))
    expect(request).toMatchObject({ model: 'grok-4-1-fast-non-reasoning', max_tokens: 2000, temperature: 0.3 })
    expect(request.response_format.type).toBe('json_schema')
    expect(request.messages[1].content).not.toContain('email')
  })

  it('menggunakan json_object jika xAI menolak json_schema', async () => {
    const sent: RequestInit[] = []
    const fetchMock = vi.fn()
      .mockImplementationOnce(async (_input: RequestInfo | URL, init?: RequestInit) => { sent.push(init ?? {}); return response(400, { error: { message: 'response_format json_schema unsupported' } }) })
      .mockImplementationOnce(async (_input: RequestInfo | URL, init?: RequestInit) => { sent.push(init ?? {}); return response(200, { choices: [{ message: { content: JSON.stringify(validOutput) } }], model: 'grok-test' }) })
    expect((await handle(payload, 'test-key', fetchMock as unknown as typeof fetch)).status).toBe(200)
    expect(JSON.parse(String(sent[1].body)).response_format).toEqual({ type: 'json_object' })
  })

  it('memetakan konten JSON rusak menjadi upstream', async () => {
    const fetchMock = vi.fn(async () => response(200, { choices: [{ message: { content: '{rusak' } }] }))
    expect(await handle(payload, 'test-key', fetchMock as unknown as typeof fetch)).toMatchObject({ status: 502, json: { error: 'upstream' } })
  })

  it('menolak JSON valid yang tidak lolos skema Output', async () => {
    const fetchMock = vi.fn(async () => response(200, { choices: [{ message: { content: JSON.stringify({ note: 'Catatan', hypotheses: [{ id: 'unknown' }] }) } }] }))
    expect(await handle(payload, 'test-key', fetchMock as unknown as typeof fetch)).toMatchObject({ status: 502, json: { error: 'upstream' } })
  })

  it.each([[401, 'auth'], [403, 'auth'], [429, 'rate']] as const)('memetakan HTTP %s', async (status, code) => {
    const fetchMock = vi.fn(async () => response(status, { error: { message: 'ditolak' } }))
    expect(await handle(payload, 'test-key', fetchMock as unknown as typeof fetch)).toMatchObject({ json: { error: code } })
  })

  it('memetakan timeout ke network dan tanpa key ke no_key', async () => {
    const hanging = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }))
    expect(await handle(payload, 'test-key', hanging as unknown as typeof fetch, undefined, 5)).toMatchObject({ status: 502, json: { error: 'network' } })
    expect(await handle(payload, undefined)).toMatchObject({ status: 503, json: { error: 'no_key' } })
  })
})
