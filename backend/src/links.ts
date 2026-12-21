import { Router, type Request } from 'express'
import { randomInt } from 'node:crypto'
import bcrypt from 'bcrypt'
import { z } from 'zod'
import UAParser from 'ua-parser-js'
import geo from 'geoip-lite'
import { Campaign, Link, Click, record } from './models'
import { fail, limit, digest } from './config'
import { invalidate, resolveLink } from './cache'
import { destination, check, allowed } from './safety'
const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
export const generate = () => Array.from({ length: 7 }, () => alphabet[randomInt(62)]).join('')
export const alias = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{3,48}$/, 'Use 3–48 letters, digits, underscores or dashes')
export const id = z.string().regex(/^[a-f0-9]{24}$/)
export const tags = z.array(z.string().trim().min(1).max(36)).max(12)
const fields = z.object({
  url: destination,
  description: z.string().max(300).optional(),
  tags: tags.optional(),
  password: z
    .string()
    .min(4)
    .refine((v) => Buffer.byteLength(v) <= 72)
    .nullish(),
  campaign: id.nullish(),
  expires: z.iso.datetime().nullish(),
  limit: z.number().int().min(1).max(100000000).nullish(),
  enabled: z.boolean().optional(),
})
const create = fields.extend({ code: alias.optional() })
export function status(l: any) {
  return !l.enabled
    ? 'Inactive'
    : (l.expires && new Date(l.expires) <= new Date()) || (l.limit && l.clicks >= l.limit)
      ? 'Expired'
      : 'Active'
}
function view(l: any) {
  const { password, ...info } = l
  delete info.owner
  return { ...info, protected: !!password, status: status(l) }
}
async function prepare(
  owner: import('mongoose').Types.ObjectId | undefined,
  data: Partial<z.infer<typeof create>>,
) {
  if (data.campaign && !(await Campaign.exists({ owner, _id: data.campaign })))
    fail(404, 'Campaign not found')
  if (data.password) data.password = await bcrypt.hash(data.password, 11)
  return data
}
export async function insert(owner: import('mongoose').Types.ObjectId | undefined, input: unknown) {
  const data = await prepare(owner, create.parse(input))
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const l = await Link.create({ ...data, code: data.code || generate(), owner })
      await record(owner, 'Created /r/' + l.code, true)
      return view(l.toObject())
    } catch (e: any) {
      if (data.code || e.code !== 11000) throw e
    }
  }
  fail(503, 'Please try again')
}
export const guest = Router()
guest.post('/', limit(6, 900000), async (req, res) => {
  res.status(201).json(await insert(undefined, z.object({ url: destination }).parse(req.body)))
})
export const links = Router()
links.post('/', async (req, res) => {
  res.status(201).json(await insert(res.locals.owner, req.body))
})
links.get('/', async (req, res) => {
  const q = z
    .object({
      q: z.string().max(100).optional(),
      tag: z.string().max(36).optional(),
      campaign: id.optional(),
      status: z.enum(['Active', 'Inactive', 'Expired']).optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      sort: z.enum(['recent', 'oldest', 'clicks']).default('recent'),
      page: z.coerce.number().int().min(1).max(100000).default(1),
      size: z.coerce.number().int().min(1).max(100).default(10),
    })
    .parse(req.query)
  const { owner } = res.locals,
    f: any = { owner }
  if (q.q) {
    const re = new RegExp(q.q.replace(/[^a-z0-9]/gi, '\\$&'), 'i')
    f.$or = [{ code: re }, { url: re }, { description: re }, { tags: re }]
  }
  if (q.tag) f.tags = q.tag
  if (q.campaign) f.campaign = q.campaign
  if (q.from || q.to)
    f.createdAt = {
      ...(q.from && { $gte: new Date(q.from) }),
      ...(q.to && { $lt: new Date(Date.parse(q.to) + 86400000) }),
    }
  if (q.status) {
    f.enabled = q.status !== 'Inactive'
    const expired = {
      $or: [
        { $and: [{ $ne: [{ $ifNull: ['$expires', null] }, null] }, { $lte: ['$expires', new Date()] }] },
        { $and: [{ $gt: ['$limit', 0] }, { $gte: ['$clicks', '$limit'] }] },
      ],
    }
    if (f.enabled) f.$expr = q.status === 'Expired' ? expired : { $not: [expired] }
  }
  const [items, total, allTags] = await Promise.all([
    Link.find(f)
      .sort(q.sort === 'clicks' ? { clicks: -1, _id: -1 } : { _id: q.sort === 'oldest' ? 1 : -1 })
      .skip((q.page - 1) * q.size)
      .limit(q.size)
      .lean(),
    Link.countDocuments(f),
    Link.distinct('tags', { owner }),
  ])
  res.json({ items: items.map(view), total, tags: allTags })
})
links.delete('/', async (req, res) => {
  const { owner } = res.locals,
    codes = z.array(alias).min(1).max(100).parse(req.body?.codes)
  const filter = { owner, code: { $in: codes } }
  const { deletedCount } = await Link.deleteMany(filter)
  await invalidate(...codes)
  await Click.deleteMany(filter)
  await record(owner, 'Deleted ' + deletedCount + ' links')
  res.json({ deletedCount })
})
links.get('/:code', async (req, res) => {
  const l = await Link.findOne({ owner: res.locals.owner, code: alias.parse(req.params.code) }).lean()
  if (!l) fail(404, 'Link not found')
  res.json(view(l))
})
links.patch('/:code', async (req, res) => {
  const { owner } = res.locals,
    code = alias.parse(req.params.code)
  const update = await prepare(owner, fields.partial().parse(req.body))
  const l = await Link.findOneAndUpdate(
    { owner, code },
    { $set: update, $inc: { __v: 1 }, ...(update.url ? { $unset: { health: 1 } } : {}) },
    { returnDocument: 'after' },
  ).lean()
  if (!l) fail(404, 'Link not found')
  await invalidate(code)
  await record(owner, 'Updated /r/' + code)
  res.json(view(l))
})
links.post('/:code/check', limit(10), async (req, res) => {
  const { owner } = res.locals,
    code = alias.parse(req.params.code)
  const l = await Link.findOne({ owner, code })
  if (!l) fail(404, 'Link not found')
  const start = Date.now(),
    status = await check(l.url).catch(() => 0)
  const health = { status, ms: Date.now() - start, at: new Date() }
  await Link.updateOne({ _id: l._id, url: l.url }, { health })
  if (!status || status >= 400) await record(owner, 'Health check failed for /r/' + code, true)
  res.json(health)
})
export const publicLinks = Router()
publicLinks.get('/:code', async (req, res) => {
  const l = await Link.findOne({ code: alias.parse(req.params.code) })
  if (!l) fail(404, 'Link not found')
  res.json({
    code: l.code,
    status: status(l),
    protected: !!l.password,
    ...(!l.password && status(l) === 'Active' ? { url: l.url, description: l.description } : {}),
  })
})
function event(req: Request, link: any) {
  const ua = (req.get('user-agent') || '').slice(0, 400),
    client = new UAParser(ua).getResult()
  const ip = req.ip?.replace(/^::ffff:/, '') || '',
    loc = geo.lookup(ip)
  let source = 'Direct'
  try {
    source = new URL(req.get('referer') || '').hostname || source
  } catch {
    /* no referrer */
  }
  return {
    owner: link.owner,
    code: link.code,
    visitor: digest(link.owner + '|' + ip + '|' + ua),
    device: client.device.type || 'desktop',
    browser: client.browser.name || 'Unknown',
    os: client.os.name || 'Unknown',
    country: loc?.country || 'Unknown',
    region: loc?.region || 'Unknown',
    source,
  }
}
export const redirect = Router()
redirect.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})
redirect.post('/:code', limit(10))
redirect.all('/:code', async (req, res) => {
  const code = alias.parse(req.params.code),
    post = req.method === 'POST'
  if (!['GET', 'POST', 'HEAD'].includes(req.method)) fail(405, 'Unsupported method')
  for (let attempt = 0; attempt < 2; attempt++) {
    const l = await resolveLink(code, attempt === 0 && req.app.locals.cache !== false)
    if (!l || !allowed(l.url)) return res.redirect('/missing')
    // Cached counts are hints. A conditional MongoDB update checks both version and quota.
    if (
      !l.enabled ||
      (l.expires && Date.parse(l.expires) <= Date.now()) ||
      (l.limit && l.clicks >= l.limit)
    ) {
      if (!attempt) continue
      if (post) fail(410, 'Link unavailable')
      return res.redirect('/expired')
    }
    if (l.password) {
      if (!post) return res.redirect('/unlock/' + code)
      if (!(await bcrypt.compare(z.string().max(72).parse(req.body?.password), l.password)))
        fail(403, 'Incorrect password')
    }
    if (req.method === 'HEAD') return res.sendStatus(200)
    const result = await Link.updateOne(
      {
        _id: l._id,
        __v: l.__v,
        enabled: true,
        ...(l.limit ? { clicks: { $lt: l.limit } } : {}),
        $or: [{ expires: null }, { expires: { $gt: new Date() } }],
      },
      { $inc: { clicks: 1 } },
      { timestamps: false },
    )
    if (!result.matchedCount) {
      await invalidate(code)
      continue
    }
    if (l.owner) await Click.create(event(req, l))
    if (post) return res.json({ url: l.url })
    return res.redirect(302, l.url)
  }
  if (post) fail(410, 'Link unavailable')
  res.redirect('/expired')
})
