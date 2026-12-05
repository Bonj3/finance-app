import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../auth'
import { getPool } from '../db/pool'
import { mapProfileRow } from './state'
import { upsertSnapshot } from '../score-snapshots'
import { ensurePrimaryMission } from '../primary-missions'
import { loadUserState } from './state'

const money = z.number().finite().min(0)
const HypIdEnum = z.enum(['skill', 'access', 'time', 'habit', 'leak', 'debt'])

const ProfilePatchSchema = z.object({
  name: z.string().trim().max(80).optional(),
  skill: z.string().max(120).optional(),
  skillDemand: z.enum(['low', 'mid', 'high', 'unknown']).optional(),
  hoursPerWeek: z.number().int().min(0).max(168).optional(),
  assets: money.optional(),
  debts: money.optional(),
  debtPayment: money.optional(),
  estIncome: money.optional(),
  estEssential: money.optional(),
  budget: money.optional(),
  aiConsent: z.boolean().optional(),
})

const UpdateProfileSchema = z
  .object({
    onboarded: z.boolean().optional(),
    profile: ProfilePatchSchema.optional(),
    evidence: z.record(HypIdEnum, z.number().finite().min(-100).max(100)).optional(),
  })
  .refine((v) => v.onboarded !== undefined || v.profile !== undefined || v.evidence !== undefined, {
    message: 'Minimal satu bagian profil harus diisi.',
  })

export const profileRouter = Router()

profileRouter.use(requireAuth)

profileRouter.get('/', async (req, res) => {
  try {
    const { rows } = await getPool().query(
      `SELECT onboarded, name, skill, skill_demand, hours_per_week, assets, debts,
              debt_payment, est_income, est_essential, budget, plan, ai_consent, evidence
       FROM profiles
       WHERE user_id = $1`,
      [req.userId!]
    )
    res.status(200).json(mapProfileRow(rows[0]))
  } catch (err) {
    console.error('[ascent] GET /api/profile', err)
    res.status(500).json({ error: 'internal' })
  }
})

const updateProfileHandler = async (req: import('express').Request, res: import('express').Response) => {
  const parsed = UpdateProfileSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'bad_request', message: parsed.error.issues[0]?.message || 'Data profil tidak valid.' })
    return
  }

  const userId = req.userId!
  const pool = getPool()

  try {
    const curRes = await pool.query(
      `SELECT onboarded, name, skill, skill_demand, hours_per_week, assets, debts,
              debt_payment, est_income, est_essential, budget, plan, ai_consent, evidence
       FROM profiles
       WHERE user_id = $1`,
      [userId]
    )
    const cur = mapProfileRow(curRes.rows[0])
    const p = parsed.data.profile ?? {}
    const nextOnboarded = parsed.data.onboarded ?? cur.onboarded
    const nextEvidence = parsed.data.evidence ?? cur.evidence
    const nextProfile = {
      name: p.name ?? cur.profile.name,
      skill: p.skill ?? cur.profile.skill,
      skillDemand: p.skillDemand ?? cur.profile.skillDemand,
      hoursPerWeek: p.hoursPerWeek ?? cur.profile.hoursPerWeek,
      assets: Math.round(p.assets ?? cur.profile.assets),
      debts: Math.round(p.debts ?? cur.profile.debts),
      debtPayment: Math.round(p.debtPayment ?? cur.profile.debtPayment),
      estIncome: Math.round(p.estIncome ?? cur.profile.estIncome),
      estEssential: Math.round(p.estEssential ?? cur.profile.estEssential),
      budget: Math.round(p.budget ?? cur.profile.budget),
      plan: cur.profile.plan,
      aiConsent: p.aiConsent ?? cur.profile.aiConsent,
    }

    const { rows } = await pool.query(
      `INSERT INTO profiles (
         user_id, onboarded, name, skill, skill_demand, hours_per_week,
         assets, debts, debt_payment, est_income, est_essential, budget,
         plan, ai_consent, evidence, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, now())
       ON CONFLICT (user_id) DO UPDATE SET
         onboarded = EXCLUDED.onboarded,
         name = EXCLUDED.name,
         skill = EXCLUDED.skill,
         skill_demand = EXCLUDED.skill_demand,
         hours_per_week = EXCLUDED.hours_per_week,
         assets = EXCLUDED.assets,
         debts = EXCLUDED.debts,
         debt_payment = EXCLUDED.debt_payment,
         est_income = EXCLUDED.est_income,
         est_essential = EXCLUDED.est_essential,
         budget = EXCLUDED.budget,
         plan = EXCLUDED.plan,
         ai_consent = EXCLUDED.ai_consent,
         evidence = EXCLUDED.evidence,
         updated_at = now()
       RETURNING onboarded, name, skill, skill_demand, hours_per_week, assets, debts,
                 debt_payment, est_income, est_essential, budget, plan, ai_consent, evidence`,
      [
        userId,
        nextOnboarded,
        nextProfile.name,
        nextProfile.skill,
        nextProfile.skillDemand,
        nextProfile.hoursPerWeek,
        nextProfile.assets,
        nextProfile.debts,
        nextProfile.debtPayment,
        nextProfile.estIncome,
        nextProfile.estEssential,
        nextProfile.budget,
        nextProfile.plan,
        nextProfile.aiConsent,
        JSON.stringify(nextEvidence),
      ]
    )

    const mapped = mapProfileRow(rows[0])
    if (!cur.onboarded && nextOnboarded) {
      await pool.query(`INSERT INTO events (user_id,event_name,payload) VALUES ($1,'onboarding_done',$2::jsonb)`, [userId, JSON.stringify({ completed: true })])
    }
    let primaryMission = null
    if (nextOnboarded) {
      await upsertSnapshot(userId)
      primaryMission = await ensurePrimaryMission(pool, userId, await loadUserState(pool, userId))
    }
    res.status(200).json({ ...mapped, primaryMission })
  } catch (err) {
    console.error('[ascent] PUT /api/profile', err)
    res.status(500).json({ error: 'internal' })
  }
}

profileRouter.put('/', updateProfileHandler)
profileRouter.patch('/', updateProfileHandler)
