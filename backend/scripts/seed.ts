import { production, uri } from '../src/config'
import { Campaign, Click, connect, Link, User, record } from '../src/models'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { randomInt } from 'node:crypto'
async function seed() {
  const password = process.env.DEMO_PASSWORD
  if (
    production ||
    !/^mongodb:\/\/(localhost|127\.0\.0\.1):/.test(uri) ||
    !password ||
    password.length < 10
  )
    throw Error('Set DEMO_PASSWORD (10+ characters) and use local development MongoDB')
  await connect()
  const user = await User.create({
    email: 'demo@example.org',
    name: 'Demo Workspace',
    hash: await bcrypt.hash(password, 12),
  })
  const owner = user._id
  const campaign = await Campaign.create({ owner, name: 'Product launch', tags: ['social', 'launch'] })
  const links = [
    'launch',
    'newsletter',
    'quickstart',
    'design-system',
    'release-notes',
    'community',
    'winter-sale',
    'roadmap',
    'early-access',
    'pricing',
    'careers',
    'blog',
  ]
  for (const [i, code] of links.entries()) {
    const clicks = Array.from({ length: Math.floor(3100 / (i + 1)) }, () => {
      const v = randomInt(1800)
      return {
        owner,
        code,
        at: new Date(Date.now() - Math.pow(Math.random(), 1.4) * 60 * 86400000),
        visitor: 'sample-' + v,
        country: ['US', 'US', 'IN', 'GB', 'CA', 'DE'][v % 6],
        region: ['CA', 'NY', 'DL', 'ENG', 'ON', 'BE'][v % 6],
        device: ['desktop', 'mobile', 'desktop', 'tablet', 'mobile'][v % 5],
        browser: ['Chrome', 'Safari', 'Edge', 'Firefox', 'Chrome'][v % 5],
        os: ['Windows', 'iOS', 'Windows', 'Android', 'Android'][v % 5],
        source: ['Direct', 'github.com', 'google.com', 'linkedin.com'][randomInt(4)],
      }
    })
    await Link.create({
      owner,
      code,
      clicks: clicks.length,
      campaign: i < 4 ? campaign._id : undefined,
      createdAt: new Date(Date.now() - 65 * 86400000 + i * 60000),
      url: 'https://example.org/' + code,
      tags: [i % 2 ? 'social' : 'web'],
      expires: i === 6 ? new Date(Date.now() - 86400000) : undefined,
      enabled: i !== 8,
    })
    await Click.insertMany(clicks)
  }
  await record(owner, 'Imported sample events for development', true)
}
seed().finally(() => mongoose.disconnect())
