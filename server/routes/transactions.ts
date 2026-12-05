import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { EXPENSE_CATS, INCOME_CATS } from '../../src/lib'
import { mapTxRow } from './state'
import { upsertSnapshot } from '../score-snapshots'
import { ensurePrimaryMission } from '../primary-missions'
import { loadUserState } from './state'

const EXPENSE_IDS = new Set(EXPENSE_CATS.map((c) => c.id))
const INCOME_IDS = new Set(INCOME_CATS.map((c) => c.id))

function isValidYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

const TxInputSchema = z
  .object({
    id: z.string().uuid('ID transaksi tidak valid.').optional(),
    type: z.enum(['income', 'expense']),
    amount: z.number().finite().min(0, 'Nominal tidak boleh negatif.'),
    category: z.string().min(1),
    date: z.string().refine(isValidYmd, 'Format tanggal harus YYYY-MM-DD yang valid.'),
    note: z.string().trim().max(120, 'Catatan maksimal 120 karakter.').optional(),
  })
  .superRefine((val, ctx) => {
    const allowed = val.type === 'expense' ? EXPENSE_IDS : INCOME_IDS
    if (!allowed.has(val.category)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Kategori tidak dikenal untuk tipe transaksi ini.',
      })
    }
  })

const MonthQuerySchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Parameter bulan harus berformat YYYY-MM.')

const UuidParamSchema = z.string().uuid('ID harus berformat UUID.')

export const transactionsRouter = Router()

transactionsRouter.use(requireAuth)

transactionsRouter.get('/', async (req, res) => {
  const rawMonth = typeof req.query.month === 'string' ? req.query.month : undefined
  if (rawMonth !== undefined) {
    const parsedMonth = MonthQuerySchema.safeParse(rawMonth)
    if (!parsedMonth.success) {
      res.status(400).json({ error: 'bad_request', message: parsedMonth.error.issues[0]?.message })
      return
    }
  }

  const userId = req.userId!
  const pool = getPool()

  try {
    const { rows } = rawMonth
      ? await pool.query(
          `SELECT id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note
           FROM transactions
           WHERE user_id = $1
             AND tx_date >= ($2 || '-01')::date
             AND tx_date < (($2 || '-01')::date + interval '1 month')
           ORDER BY tx_date DESC, created_at DESC`,
          [userId, rawMonth]
        )
      : await pool.query(
          `SELECT id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note
           FROM transactions
           WHERE user_id = $1
           ORDER BY tx_date DESC, created_at DESC`,
          [userId]
        )

    res.status(200).json({ transactions: rows.map(mapTxRow) })
  } catch (err) {
    console.error('[ascent] GET /api/transactions', err)
    res.status(500).json({ error: 'internal' })
  }
})

transactionsRouter.post('/', async (req, res) => {
  const parsed = TxInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request', message: parsed.error.issues[0]?.message || 'Transaksi tidak valid.' })
    return
  }

  const { id, type, amount, category, date, note } = parsed.data
  const userId = req.userId!
  const rounded = Math.round(amount)

  try {
    const { rows } = id
      ? await getPool().query(
          `INSERT INTO transactions (id, user_id, type, amount, category, tx_date, note)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note`,
          [id, userId, type, rounded, category, date, note || null]
        )
      : await getPool().query(
          `INSERT INTO transactions (user_id, type, amount, category, tx_date, note)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note`,
          [userId, type, rounded, category, date, note || null]
        )

    await upsertSnapshot(userId)
    await ensurePrimaryMission(getPool(), userId, await loadUserState(getPool(), userId))
    res.status(201).json({ transaction: mapTxRow(rows[0]) })
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === '23505') {
      res.status(409).json({ error: 'conflict', message: 'ID transaksi sudah digunakan.' })
      return
    }
    console.error('[ascent] POST /api/transactions', err)
    res.status(500).json({ error: 'internal' })
  }
})

transactionsRouter.put('/:id', async (req, res) => {
  const idParsed = UuidParamSchema.safeParse(req.params.id)
  if (!idParsed.success) {
    res.status(400).json({ error: 'bad_request', message: idParsed.error.issues[0]?.message })
    return
  }

  const bodyParsed = TxInputSchema.safeParse(req.body)
  if (!bodyParsed.success) {
    res.status(400).json({ error: 'bad_request', message: bodyParsed.error.issues[0]?.message || 'Transaksi tidak valid.' })
    return
  }

  const { type, amount, category, date, note } = bodyParsed.data
  const rounded = Math.round(amount)

  try {
    const { rows } = await getPool().query(
      `UPDATE transactions
       SET type = $1, amount = $2, category = $3, tx_date = $4, note = $5, updated_at = now()
       WHERE id = $6 AND user_id = $7
       RETURNING id, type, amount, category, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note`,
      [type, rounded, category, date, note || null, idParsed.data, req.userId!]
    )

    if (!rows[0]) {
      res.status(404).json({ error: 'not_found' })
      return
    }
    await upsertSnapshot(req.userId!)
    await ensurePrimaryMission(getPool(), req.userId!, await loadUserState(getPool(), req.userId!))
    res.status(200).json({ transaction: mapTxRow(rows[0]) })
  } catch (err) {
    console.error('[ascent] PUT /api/transactions/:id', err)
    res.status(500).json({ error: 'internal' })
  }
})

transactionsRouter.delete('/:id', async (req, res) => {
  const idParsed = UuidParamSchema.safeParse(req.params.id)
  if (!idParsed.success) {
    res.status(400).json({ error: 'bad_request', message: idParsed.error.issues[0]?.message })
    return
  }

  try {
    const { rowCount } = await getPool().query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
      [idParsed.data, req.userId!]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: 'not_found' })
      return
    }
    await upsertSnapshot(req.userId!)
    await ensurePrimaryMission(getPool(), req.userId!, await loadUserState(getPool(), req.userId!))
    res.status(200).json({ ok: true, id: idParsed.data })
  } catch (err) {
    console.error('[ascent] DELETE /api/transactions/:id', err)
    res.status(500).json({ error: 'internal' })
  }
})
