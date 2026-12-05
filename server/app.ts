import cookieParser from 'cookie-parser'
import express, { type NextFunction, type Request, type Response } from 'express'
import { authRouter, requireSameOrigin } from './auth'
import { loadServerEnv } from './db/env'
import { checkDbHealth } from './db/pool'
import { hypothesesRouter } from './hypotheses'
import { accountRouter } from './routes/account'
import { missionsRouter } from './routes/missions'
import { profileRouter } from './routes/profile'
import { stateRouter } from './routes/state'
import { transactionsRouter } from './routes/transactions'
import { adminRouter } from './routes/admin'
import { diagnosisRouter, subscriptionRouter } from './routes/subscription'

export function createApp() {
  loadServerEnv()

  const app = express()
  app.use(cookieParser())
  app.use(requireSameOrigin)
  app.use(express.json({ limit: '64kb' }))

  // Tangani JSON tidak valid atau payload melebihi batas agar respons tetap konsisten.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'bad_request' })
      return
    }
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'bad_request' })
      return
    }
    next(err)
  })

  app.get('/api/health', async (_req, res) => {
    const health = await checkDbHealth()
    const timestamp = new Date().toISOString()
    if (!health.ok) {
      res.status(503).json({ ok: false, db: 'disconnected', error: health.error, timestamp })
      return
    }
    res.status(200).json({ ok: true, db: 'connected', timestamp })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/account', accountRouter)
  app.use('/api/profile', profileRouter)
  app.use('/api/transactions', transactionsRouter)
  app.use('/api', stateRouter)
  app.use('/api', missionsRouter)
  app.use('/api/hypotheses', hypothesesRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api/subscription', subscriptionRouter)
  app.use('/api/diagnosis', diagnosisRouter)

  return app
}
