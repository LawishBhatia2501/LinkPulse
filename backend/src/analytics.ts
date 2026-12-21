import { Router } from 'express'
import { z } from 'zod'
import { Link, Click } from './models'
import { alias } from './links'
import { fail } from './config'
const day = 86400000
const dimensions = ['country', 'region', 'browser', 'os', 'device', 'source', 'code']
const counts = (by: any) => [
  { $group: { _id: by, value: { $sum: 1 } } },
  { $sort: { value: -1 } },
  { $limit: 10 },
  { $project: { _id: 0, name: '$_id', value: 1 } },
]
const totals = [
  { $group: { _id: '$visitor', n: { $sum: 1 } } },
  { $group: { _id: null, clicks: { $sum: '$n' }, unique: { $sum: 1 } } },
]
export const analytics = Router()
analytics.get('/', async (req, res) => {
  const { owner } = res.locals
  const { code, from, to, unit } = z
    .object({
      code: alias.optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      unit: z.enum(['day', 'week', 'month']).default('day'),
    })
    .parse(req.query)
  const end = to ? Date.parse(to) + day : Math.floor(Date.now() / day) * day + day,
    start = from ? Date.parse(from) : end - 30 * day
  if (start >= end || end - start > 366 * day) fail(400, 'Choose a range of 1 to 366 days')
  const filter = { owner, ...(code ? { code } : {}) }
  if (code && !(await Link.exists(filter))) fail(404, 'Link not found')
  const current = { ...filter, at: { $gte: new Date(start), $lt: new Date(end) } }
  const [result, previous, links, recent] = await Promise.all([
    Click.aggregate([
      { $match: current },
      {
        $facet: {
          totals,
          series: [
            {
              $group: {
                _id: { date: { $dateTrunc: { date: '$at', unit } }, visitor: '$visitor' },
                n: { $sum: 1 },
              },
            },
            { $group: { _id: '$_id.date', clicks: { $sum: '$n' }, unique: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          ...Object.fromEntries(dimensions.map((k) => [k, counts('$' + k)])),
          hours: counts({ $hour: '$at' }),
        },
      },
    ] as any),
    Click.aggregate([
      { $match: { ...filter, at: { $gte: new Date(2 * start - end), $lt: new Date(start) } } },
      ...totals,
    ]),
    Link.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          inactive: { $sum: { $cond: ['$enabled', 0, 1] } },
          expired: {
            $sum: {
              $cond: [
                {
                  $and: [
                    '$enabled',
                    {
                      $or: [
                        { $and: [{ $gt: ['$expires', null] }, { $lte: ['$expires', new Date()] }] },
                        { $and: [{ $gt: ['$limit', 0] }, { $gte: ['$clicks', '$limit'] }] },
                      ],
                    },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Click.find(current, 'at code source country device browser').sort({ at: -1 }).limit(10).lean(),
  ])
  const data = result[0],
    summary = links[0] || { total: 0, inactive: 0, expired: 0 }
  const series = new Map(data.series.map((p: any) => [p._id.toISOString().slice(0, 10), p]))
  const bins = new Set<string>()
  for (let t = start; t < end; t += day) {
    const d = new Date(t)
    if (unit === 'week') d.setUTCDate(d.getUTCDate() - d.getUTCDay())
    if (unit === 'month') d.setUTCDate(1)
    bins.add(d.toISOString().slice(0, 10))
  }
  res.json({
    ...data,
    series: [...bins].map((date) => ({ date, clicks: 0, unique: 0, ...(series.get(date) as object) })),
    totals: data.totals[0] || { clicks: 0, unique: 0 },
    previous: previous[0] || null,
    links: { ...summary, active: summary.total - summary.inactive - summary.expired },
    recent,
  })
})
