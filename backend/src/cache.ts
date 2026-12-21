import { Redis } from 'ioredis'
import { Link } from './models'
export const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      connectTimeout: 800,
      commandTimeout: 300,
      retryStrategy: (n) => Math.min(1000 * n, 30000),
    })
  : null
redis?.on('error', () => {
  /* Redis is optional. Health reports its current state. */
})
const key = (code: string) => 'lp:' + Link.db.name + ':' + code
export async function invalidate(...codes: string[]) {
  if (codes.length && redis?.status === 'ready') await redis.del(...codes.map(key)).catch(() => {})
}
export async function resolveLink(code: string, useCache = true) {
  if (useCache && redis?.status === 'ready') {
    const hit = await redis.get(key(code)).catch(() => null)
    if (hit) return JSON.parse(hit)
  }
  const link = await Link.findOne({ code }).lean()
  if (useCache && link && !link.password && redis?.status === 'ready')
    await redis.set(key(code), JSON.stringify(link), 'EX', 120).catch(() => {})
  return link
}
