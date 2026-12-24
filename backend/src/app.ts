import express, { type ErrorRequestHandler } from 'express'
import path from 'node:path'
import mongoose from 'mongoose'
import cors from 'cors'
import helmet from 'helmet'
import swagger from 'swagger-ui-express'
import { z } from 'zod'
import { postgresReady } from './postgres'
import { origin, limit, log, fail, postgres } from './config'
import { auth, identify, account, required } from './auth'
import { links, redirect, publicLinks, guest, alias } from './links'
import { Report } from './models'
import { redis } from './cache'
import { analytics } from './analytics'
import { tools } from './tools'
import { spec } from './openapi'
export const app = express()
app.set('trust proxy', Number(process.env.TRUST_PROXY || (process.env.VERCEL === '1' ? 1 : 0)))
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { 'upgrade-insecure-requests': origin.startsWith('https:') ? [] : null },
    },
    referrerPolicy: { policy: 'no-referrer' },
  }),
)
app.use(cors({ origin, credentials: true }))
app.use((req, res, next) => {
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    !(req.headers.authorization && /^\/api\/(links|analytics)(\/|$)/.test(req.path))
  ) {
    if (req.get('X-LinkPulse') !== '1' || (req.get('origin') && req.get('origin') !== origin))
      fail(403, 'Invalid request origin or missing X-LinkPulse header')
  }
  next()
})
app.use(express.json({ limit: '64kb' }))
app.get('/api/health', async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  const ok = postgres ? await postgresReady() : mongoose.connection.readyState === 1
  res.status(ok ? 200 : 503).json({ ok, redis: redis?.status === 'ready' })
})
app.get('/api/openapi.json', (_req, res) => res.json(spec))
app.use('/docs', swagger.serve, swagger.setup(spec, { swaggerOptions: { validatorUrl: null } }))
app.use('/r', limit(600), redirect)
app.use('/api', limit(150), (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use('/api/auth', auth)
app.use('/api/guest', guest)
app.use('/api/public', publicLinks)
app.post('/api/report', limit(4, 900000), async (req, res) => {
  await Report.create(
    z.object({ code: alias, reason: z.string().trim().min(5).max(500) }).parse(req.body),
  )
  res.json({ ok: true })
})
app.use('/api', identify)
app.use('/api/me', account)
app.use('/api', required)
app.use('/api/links', links)
app.use('/api/analytics', analytics)
app.use('/api', tools)
app.use('/api', () => fail(404, 'Endpoint not found'))
const dir = path.resolve(__dirname, '../../../frontend/dist')
app.use(express.static(dir))
app.get('/{*path}', (_req, res) => res.sendFile(path.join(dir, 'index.html')))
const errors: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0].message })
    return
  }
  if (err.code === 11000) {
    res
      .status(409)
      .json({ error: err.keyPattern?.code ? 'Alias already taken' : 'Email already registered' })
    return
  }
  const status = err.status || 500
  if (status >= 500) log.error({ type: err.name, method: req.method, status }, 'Request failed')
  res.status(status).json({
    error:
      status >= 500 && !err.status
        ? 'Internal server error'
        : err.type
          ? 'Invalid request body'
          : err.message,
    code: err.code === 'EXPIRED' ? err.code : undefined,
  })
}
app.use(errors)
