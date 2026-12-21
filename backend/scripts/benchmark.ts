import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import request from 'supertest'
import mongoose from 'mongoose'
import { app } from '../src/app'
import { connect, Link, Click } from '../src/models'
import { redis, invalidate } from '../src/cache'
import { production, uri } from '../src/config'
async function run() {
  if (production || !/^mongodb:\/\/(localhost|127\.0\.0\.1):/.test(uri))
    throw Error('Use a local development database')
  await connect()
  if (redis?.status !== 'ready') throw Error('Redis is required to run both paths')
  const code = randomUUID(),
    owner = new mongoose.Types.ObjectId()
  await Link.create({ owner, code, url: 'https://example.org/' })
  try {
    const http = request(app),
      sample = async (cache: boolean) => {
        app.locals.cache = cache
        const start = performance.now()
        await http
          .get('/r/' + code)
          .expect(302)
          .expect('Location', 'https://example.org/')
        return performance.now() - start
      }
    for (let i = 0; i < 20; i++) await sample(i % 2 === 1)
    const values: number[][] = [[], []]
    for (let i = 0; i < 200; i++) values[i % 2].push(await sample(i % 2 === 1))
    for (const [index, arr] of values.entries()) {
      arr.sort((a, b) => a - b)
      console.log(index ? 'Redis' : 'MongoDB only', {
        n: arr.length,
        medianMs: ((arr[49] + arr[50]) / 2).toFixed(2),
        p95Ms: arr[94].toFixed(2),
      })
    }
  } finally {
    await Link.deleteOne({ owner })
    await Click.deleteMany({ owner })
    await invalidate(code)
  }
}
run().finally(async () => {
  redis?.disconnect()
  await mongoose.disconnect()
})
