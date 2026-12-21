// Test the exact compiled Express entry point with the Vercel environment names.
import { randomBytes } from 'node:crypto'
import { strict as assert } from 'node:assert'
import request from 'supertest'
import mongoose from 'mongoose'
import handler from '../api/server.js'
const db = 'linkpulse_function_' + process.pid
process.env.VERCEL = '1'
process.env.VERCEL_ENV = 'production'
process.env.VERCEL_PROJECT_PRODUCTION_URL = 'linkpulse.example.org'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/' + db
process.env.MONGO_URI = ''
process.env.APP_URL = ''
process.env.REDIS_URL = ''
process.env.JWT_SECRET = randomBytes(48).toString('hex')
const http = request(handler)
try {
  await Promise.all(
    ['/api/health', '/api/me', '/api/openapi.json', '/docs/', '/docs/swagger-ui.css'].map((path) =>
      http.get(path).expect(200),
    ),
  )
  const { body } = await http
    .post('/api/guest')
    .set('X-LinkPulse', '1')
    .set('Origin', 'https://linkpulse.example.org')
    .send({ url: 'https://example.org/post' })
    .expect(201)
  assert.match(body.code, /^[A-Za-z0-9]{7}$/)
  await http
    .get('/r/' + body.code)
    .expect(302)
    .expect('Location', 'https://example.org/post')
  console.log('Function startup, health, docs and short redirect passed.')
} finally {
  if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
