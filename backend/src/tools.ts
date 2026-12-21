import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { Campaign, Link, Activity, Notification, Key, record } from './models'
import { id, tags } from './links'
import { digest, fail } from './config'
export const tools = Router()
const name = z.string().trim().min(1).max(80)
tools.get('/campaigns', async (_req, res) => {
  const { owner } = res.locals
  const [list, stats] = await Promise.all([
    Campaign.find({ owner }).sort({ _id: -1 }).lean(),
    Link.aggregate([
      { $match: { owner } },
      { $group: { _id: '$campaign', links: { $sum: 1 }, clicks: { $sum: '$clicks' } } },
    ]),
  ])
  res.json(
    list.map((c) => {
      const s = stats.find((v) => String(v._id) === String(c._id))
      return { ...c, links: s?.links || 0, clicks: s?.clicks || 0 }
    }),
  )
})
tools.post('/campaigns', async (req, res) => {
  const data = z.object({ name, tags }).parse(req.body),
    { owner } = res.locals
  const c = await Campaign.create({ ...data, owner })
  await record(owner, 'Created campaign ' + c.name)
  res.status(201).json(c)
})
tools.get('/keys', async (_req, res) => {
  res.json(await Key.find({ owner: res.locals.owner }, '-hash'))
})
tools.post('/keys', async (req, res) => {
  const token = 'lp_' + randomBytes(32).toString('hex'),
    { owner } = res.locals
  await Key.create({ owner, name: name.parse(req.body?.name), hash: digest(token) })
  await record(owner, 'Generated an API key', true)
  res.status(201).json({ token })
})
tools.delete('/keys/:id', async (req, res) => {
  const { owner } = res.locals
  if (!(await Key.findOneAndDelete({ owner, _id: id.parse(req.params.id) }))) fail(404, 'Key not found')
  await record(owner, 'Revoked an API key', true)
  res.json({ ok: true })
})
tools.get('/activity', async (_req, res) => {
  const { owner } = res.locals
  const [activity, notifications, expiring] = await Promise.all([
    Activity.find({ owner }).sort({ _id: -1 }).limit(100),
    Notification.find({ owner, read: false }).sort({ _id: -1 }).limit(50),
    Link.find(
      { owner, enabled: true, expires: { $gte: new Date(), $lt: new Date(Date.now() + 7 * 86400000) } },
      'code expires',
    )
      .sort({ expires: 1 })
      .limit(20),
  ])
  res.json({ activity, notifications, expiring })
})
tools.post('/activity/read', async (_req, res) => {
  await Notification.updateMany({ owner: res.locals.owner }, { read: true })
  res.json({ ok: true })
})
