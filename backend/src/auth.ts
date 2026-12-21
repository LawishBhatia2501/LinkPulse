import { Router, type Request, type Response, type NextFunction } from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { parse } from 'cookie'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import { Activity, Campaign, Click, Key, Link, Notification, Session, User, record } from './models'
import { secret, origin, digest, fail, limit } from './config'
import { invalidate } from './cache'
const email = z.email().max(254).toLowerCase()
const name = z.string().trim().min(1).max(60)
export const password = z
  .string()
  .min(10)
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 bytes')
const base = z.object({ email, password })
const cookie = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: origin.startsWith('https:'),
  path: '/',
}
const tokens = (req: Request) => parse(req.headers.cookie || '')
function clear(res: Response) {
  res.clearCookie('access', cookie).clearCookie('refresh', cookie)
}
type Account = { id: string; version: number; name: string; email: string }
async function issue(user: Account, res: Response) {
  const sid = randomUUID()
  const payload = { sub: user.id, v: user.version, sid }
  const refresh = jwt.sign({ ...payload, kind: 'refresh' }, secret, { expiresIn: '30d' })
  await Session.create({
    hash: digest(refresh),
    owner: user.id,
    expires: new Date(Date.now() + 2592000000),
  })
  res.cookie('refresh', refresh, { ...cookie, maxAge: 2592000000 })
  res.cookie('access', jwt.sign({ ...payload, kind: 'access' }, secret, { expiresIn: '15m' }), {
    ...cookie,
    maxAge: 900000,
  })
  res.json({ name: user.name, email: user.email })
}
function decode(token: string, kind: string) {
  try {
    const d = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload
    if (d.kind === kind) return d
  } catch {
    return
  }
}
export async function identify(req: Request, res: Response, next: NextFunction) {
  if (req.headers.authorization) {
    if (!/^\/(links|analytics)(\/|$)/.test(req.path))
      fail(403, 'API keys are limited to links and analytics')
    const hash = digest(req.headers.authorization.replace(/^Bearer /, ''))
    const key = await Key.findOneAndUpdate({ hash }, { $inc: { uses: 1 }, last: new Date() })
    if (!key) fail(401, 'Invalid API key')
    res.locals.owner = key.owner
    return next()
  }
  const { access, refresh } = tokens(req)
  const data = decode(access || '', 'access')
  if (!data && refresh) fail(401, 'Refresh your session', 'EXPIRED')
  if (data && refresh) {
    const owner = data.sub
    const [user, active] = await Promise.all([
      User.findOne({ _id: owner, version: data.v }),
      Session.exists({ owner, hash: digest(refresh), expires: { $gt: new Date() } }),
    ])
    if (user && active) {
      res.locals.owner = user._id
      res.locals.user = user
    }
  }
  next()
}
export function required(_req: Request, res: Response, next: NextFunction) {
  if (!res.locals.owner) fail(401, 'Please log in')
  next()
}
export const auth = Router()
auth.use(limit(20, 900000))
auth.post('/register', async (req, res) => {
  const data = base.extend({ name }).parse(req.body)
  const user = await User.create({
    email: data.email,
    name: data.name,
    hash: await bcrypt.hash(data.password, 12),
  })
  await record(user._id, 'Account created')
  await issue(user, res)
})
auth.post('/login', async (req, res) => {
  const data = base.parse(req.body)
  const user = await User.findOne({ email: data.email })
  if (!user || !(await bcrypt.compare(data.password, user.hash)))
    fail(401, 'Incorrect email or password')
  await record(user._id, 'Signed in')
  await issue(user, res)
})
auth.post('/refresh', async (req, res) => {
  const raw = tokens(req).refresh || '',
    d = decode(raw, 'refresh')
  if (
    !d ||
    !(await Session.findOneAndDelete({ owner: d.sub, hash: digest(raw), expires: { $gt: new Date() } }))
  ) {
    clear(res)
    fail(401, 'Session expired')
  }
  const user = await User.findOne({ _id: d.sub, version: d.v })
  if (!user) {
    clear(res)
    fail(401, 'Session expired')
  }
  await issue(user, res)
})
auth.post('/logout', async (req, res) => {
  await Session.deleteOne({ hash: digest(tokens(req).refresh || '') })
  clear(res)
  res.json({ ok: true })
})
auth.post('/forgot', limit(5, 900000), async (req, res) => {
  const address = email.parse(req.body?.email)
  if (!process.env.SMTP_URL || !process.env.MAIL_FROM)
    fail(503, 'Email delivery is not configured. Contact the site operator.')
  const token = randomBytes(32).toString('hex')
  const user = await User.findOneAndUpdate(
    { email: address },
    { reset: digest(token), resetUntil: new Date(Date.now() + 1800000) },
  )
  if (user)
    await nodemailer
      .createTransport(process.env.SMTP_URL)
      .sendMail({
        to: user.email,
        from: process.env.MAIL_FROM,
        subject: 'Reset your LinkPulse password',
        text:
          'Open this link within 30 minutes to reset your password. ' + origin + '/reset?token=' + token,
      })
  res.json({ ok: true })
})
auth.post('/reset', async (req, res) => {
  const data = z.object({ token: z.string().length(64), password }).parse(req.body)
  const user = await User.findOneAndUpdate(
    { reset: digest(data.token), resetUntil: { $gt: new Date() } },
    {
      hash: await bcrypt.hash(data.password, 12),
      $inc: { version: 1 },
      $unset: { reset: 1, resetUntil: 1 },
    },
  )
  if (!user) fail(400, 'Invalid or expired reset link')
  await Session.deleteMany({ owner: user._id })
  await record(user._id, 'Password reset', true)
  clear(res)
  res.json({ ok: true })
})
export const account = Router()
account.get('/', (_req, res) => {
  const u = res.locals.user
  res.json(u ? { name: u.name, email: u.email } : null)
})
account.use(required)
account.patch('/', async (req, res) => {
  const data = z.object({ name }).parse(req.body)
  await User.updateOne({ _id: res.locals.owner }, data)
  await record(res.locals.owner, 'Updated profile')
  res.json({ ok: true })
})
account.post('/password', limit(5), async (req, res) => {
  const data = z.object({ current: password, password }).parse(req.body),
    { owner, user } = res.locals
  if (!(await bcrypt.compare(data.current, user.hash))) fail(400, 'Incorrect current password')
  user.hash = await bcrypt.hash(data.password, 12)
  user.version++
  user.reset = undefined
  await user.save()
  await Session.deleteMany({ owner })
  await record(owner, 'Changed password', true)
  await issue(user, res)
})
account.delete('/', limit(5), async (req, res) => {
  const { user, owner } = res.locals
  if (!(await bcrypt.compare(password.parse(req.body?.password), user.hash)))
    fail(400, 'Incorrect password')
  const codes = await Link.distinct('code', { owner })
  await User.deleteOne({ _id: owner })
  for (const m of [Session, Key, Link, Click, Campaign, Activity, Notification])
    await m.collection.deleteMany({ owner })
  await invalidate(...codes)
  clear(res)
  res.json({ ok: true })
})
