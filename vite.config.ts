import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { handle } from './server/hypotheses.ts'

/** Menyajikan POST /api/hypotheses di `npm run dev` dan `npm run preview`, dengan kunci API dari .env.local. */
function api(apiKey: string | undefined): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url !== '/api/hypotheses') return next()
    const send = (status: number, json: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(json))
    }
    if (req.method !== 'POST') return send(405, { error: 'bad_request' })
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 20_000) req.destroy()
    })
    req.on('end', async () => {
      try {
        const out = await handle(JSON.parse(raw), apiKey)
        send(out.status, out.json)
      } catch (err) {
        if (!(err instanceof SyntaxError)) console.error('[ascent] /api/hypotheses', err)
        send(err instanceof SyntaxError ? 400 : 500, { error: err instanceof SyntaxError ? 'bad_request' : 'upstream' })
      }
    })
  }
  return {
    name: 'ascent-api',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), api(loadEnv(mode, process.cwd(), '').ANTHROPIC_API_KEY)],
}))
