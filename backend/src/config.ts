import dotenv from 'dotenv'
import { randomBytes, createHmac } from 'node:crypto'
import pino from 'pino'
import { rateLimit } from 'express-rate-limit'
dotenv.config({ quiet: true })
const env = process.env
export const production = env.NODE_ENV === 'production'
if (production && (!env.APP_URL || !env.MONGO_URI || !env.JWT_SECRET || env.JWT_SECRET.length < 32))
  throw Error('Set APP_URL, MONGO_URI and a strong JWT_SECRET (32+ characters)')
export const origin = new URL(env.APP_URL || 'http://localhost:5173').origin
export const secret = env.JWT_SECRET || randomBytes(48).toString('hex')
export const digest = (s: string) => createHmac('sha256', secret).update(s).digest('hex')
export const uri = env.MONGO_URI || 'mongodb://127.0.0.1:27017/linkpulse'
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
