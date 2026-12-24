import dotenv from 'dotenv'
import { randomBytes, createHmac } from 'node:crypto'
import pino from 'pino'
import { rateLimit } from 'express-rate-limit'
dotenv.config({ quiet: true })
const env = process.env
export const production = env.NODE_ENV === 'production' || env.VERCEL === '1'
const vercelHost =
  env.VERCEL_ENV === 'preview' ? env.VERCEL_URL : env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
const appUrl = env.APP_URL || (env.VERCEL === '1' && vercelHost ? 'https://' + vercelHost : undefined)
const mongoUri = env.MONGO_URI || env.MONGODB_URI || env.MONGO_URL || env.MONGODB_URL
export const postgres = !mongoUri && !!env.DATABASE_URL
if (production && (!appUrl || (!mongoUri && !postgres) || !env.JWT_SECRET || env.JWT_SECRET.length < 32))
  throw Object.assign(
    new Error('Set APP_URL, a database URL and a strong JWT_SECRET (32+ characters)'),
    {
      name: 'ConfigurationError',
    },
  )
export const origin = new URL(appUrl || 'http://localhost:5173').origin
export const secret = env.JWT_SECRET || randomBytes(48).toString('hex')
export const digest = (s: string) => createHmac('sha256', secret).update(s).digest('hex')
export const uri = mongoUri || 'mongodb://127.0.0.1:27017/linkpulse'
export const log = pino({ level: env.NODE_ENV === 'test' ? 'silent' : 'info' })
export function fail(status: number, message: string, code?: string): never {
  throw Object.assign(new Error(message), { status, code })
}
export const limit = (max: number, windowMs = 60000) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again later.' },
  })
