import request from 'supertest'
import mongoose from 'mongoose'
import { closePostgres } from '../src/postgres'
import { randomUUID } from 'node:crypto'
import { app } from '../src/app'
import { Click, connect, Key, Link } from '../src/models'
import { redis } from '../src/cache'
import { allowed, routable } from '../src/safety'
import { generate } from '../src/links'
const http = request(app)
const alice = request.agent(app),
  bob = request.agent(app)
const header = { 'X-LinkPulse': '1' }
const creds = { name: 'Alice', email: 'alice@example.org', password: randomUUID() }
const url = 'https://example.org/post'
const create = (data: object) =>
  alice
    .post('/api/links')
    .set(header)
    .send({ url, ...data })
beforeAll(async () => {
  await connect()
})
afterAll(async () => {
  if (redis?.status === 'ready') await redis.quit()
  if (mongoose.connection.name === 'linkpulse_test_' + process.pid)
    await mongoose.connection.dropDatabase()
  if (process.env.TEST_POSTGRES_URL) {
    await closePostgres()
  }
  await mongoose.disconnect()
})
test('secure generator returns seven base62 characters', () => {
  expect(generate()).toMatch(/^[0-9a-zA-Z]{7}$/)
})
test('blocks unsafe URL forms and nonpublic address ranges', () => {
  for (const value of [
    'file:///x',
    'javascript:alert(1)',
    'http://127.1',
    'http://10.0.0.5',
    'http://[::1]',
    'https://a:b@example.org',
    'https://local',
    'http://169.254.169.254',
    'http://[::ffff:127.0.0.1]',
  ])
    expect(allowed(value)).toBe(false)
  expect(routable('192.168.0.1')).toBe(false)
  expect(routable('8.8.8.8')).toBe(true)
})
test('enforces CSRF origin and JSON header and rejects NoSQL operators', async () => {
  await http.post('/api/auth/register').send(creds).expect(403)
  await http
    .post('/api/auth/register')
    .set(header)
    .set('Origin', 'https://example.net')
    .send(creds)
    .expect(403)
  await http
    .post('/api/auth/login')
    .set(header)
    .send({ email: { $ne: null } })
    .expect(400)
  await http.get('/api/links').expect(401)
})
test('register, login and rotate sessions', async () => {
  await alice.post('/api/auth/register').set(header).send(creds).expect(200)
  await alice.post('/api/auth/logout').set(header).expect(200)
  await alice.get('/api/links').expect(401)
  await alice
    .post('/api/auth/login')
    .set(header)
    .send({ ...creds, password: randomUUID() })
    .expect(401)
  const response = await alice.post('/api/auth/login').set(header).send(creds).expect(200)
  expect(response.headers['set-cookie'][0]).toContain('HttpOnly')
  await alice.post('/api/auth/refresh').set(header).expect(200)
  await http
    .post('/api/auth/refresh')
    .set(header)
    .set('Cookie', response.headers['set-cookie'])
    .expect(401)
  await bob
    .post('/api/auth/register')
    .set(header)
    .send({ ...creds, email: 'bob@example.org' })
    .expect(200)
})
test('validates destinations and aliases, enforces unique codes and isolates owners', async () => {
  await create({ url: 'javascript:1' }).expect(400)
  await create({ code: 'ab c' }).expect(400)
  await create({ code: 'test-code', tags: ['docs'] }).expect(201)
  await create({ code: 'test-code' }).expect(409)
  await bob.patch('/api/links/test-code').set(header).send({ url }).expect(404)
  await bob.get('/api/analytics?code=test-code').expect(404)
  await bob
    .delete('/api/links')
    .set(header)
    .send({ codes: ['test-code'] })
    .expect(200, { deletedCount: 0 })
  const page = await alice.get('/api/links?tag=docs&status=Active&q=test-code').expect(200)
  expect(page.body.total).toBe(1)
})
test('records click events, groups visitors and invalidates cache on changes', async () => {
  expect(redis?.status).toBe('ready')
  const key = 'lp:' + mongoose.connection.name + ':test-code'
  for (let i = 0; i < 2; i++)
    await http
      .get('/r/test-code')
      .set('Referer', 'https://news.example.org/secret')
      .expect(302)
      .expect('Location', url)
  expect(await redis?.exists(key)).toBe(1)
  const r = await alice.get('/api/analytics?code=test-code&unit=week').expect(200)
  expect(r.body.totals).toMatchObject({ clicks: 2, unique: 1 })
  expect(r.body.source[0].name).toBe('news.example.org')
  expect(await Click.findOne().lean()).not.toHaveProperty('ip')
  await alice
    .patch('/api/links/test-code')
    .set(header)
    .send({ url: url + '2' })
    .expect(200)
  expect(await redis?.exists(key)).toBe(0)
  await http.get('/r/test-code').expect('Location', url + '2')
  await alice.patch('/api/links/test-code').set(header).send({ enabled: false }).expect(200)
  await http.get('/r/test-code').expect('Location', '/expired')
  await alice
    .delete('/api/links')
    .set(header)
    .send({ codes: ['test-code'] })
    .expect(200)
  await http.get('/r/test-code').expect('Location', '/missing')
  expect(await Click.countDocuments({ code: 'test-code' })).toBe(0)
})
test('honors expiry, parallel quota and password restrictions', async () => {
  const { body } = await create({ expires: new Date(0).toISOString() }).expect(201)
  await http.get('/r/' + body.code).expect('Location', '/expired')
  await create({ code: 'once', limit: 1 }).expect(201)
  const results = await Promise.all(Array.from({ length: 5 }, () => http.get('/r/once')))
  expect(results.filter((r) => r.headers.location === url)).toHaveLength(1)
  const password = randomUUID()
  const r = await create({ code: 'locked', password }).expect(201)
  expect(r.body.password).toBeUndefined()
  await http.get('/r/locked').expect('Location', '/unlock/locked')
  await http.post('/r/locked').set(header).send({ password: 'bad' }).expect(403)
  await http.post('/r/locked').set(header).send({ password }).expect(200, { url })
  expect((await Link.findOne({ code: 'locked' }))?.clicks).toBe(1)
})
test('key is hashed, scoped, counted and revocable', async () => {
  const { body } = await alice.post('/api/keys').set(header).send({ name: 'CI' }).expect(201)
  const key = await Key.findOne()
  expect(key?.hash).not.toBe(body.token)
  const auth = { Authorization: 'Bearer ' + body.token }
  await http.get('/api/links').set(auth).expect(200)
  await http.get('/api/me').set(auth).expect(403)
  expect((await Key.findOne())?.uses).toBe(1)
  await alice
    .delete('/api/keys/' + key?.id)
    .set(header)
    .expect(200)
  await http.get('/api/links').set(auth).expect(401)
})
test('limits guest requests', async () => {
  for (let i = 0; i < 6; i++) await http.post('/api/guest').set(header).send({ url }).expect(201)
  await http.post('/api/guest').set(header).send({ url }).expect(429)
})
test('falls back to MongoDB when Redis is disconnected', async () => {
  await redis?.quit()
  const r = await create({}).expect(201)
  await http
    .get('/r/' + r.body.code)
    .expect(302)
    .expect('Location', url)
})
