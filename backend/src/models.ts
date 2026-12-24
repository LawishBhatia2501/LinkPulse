import mongoose, { Schema, model } from 'mongoose'
import { connectPostgres } from './postgres'
import { uri, postgres } from './config'
const owner = { type: Schema.Types.ObjectId, ref: 'User', index: true }
const timestamps = { timestamps: true }
export const User = model(
  'User',
  new Schema(
    {
      email: { type: String, unique: true, required: true },
      name: { type: String, required: true },
      hash: { type: String, required: true },
      version: { type: Number, default: 0 },
      reset: String,
      resetUntil: Date,
    },
    timestamps,
  ),
)
const linkSchema = new Schema(
  {
    owner,
    code: { type: String, unique: true, required: true },
    url: { type: String, required: true },
    description: String,
    enabled: { type: Boolean, default: true },
    password: String,
    expires: Date,
    limit: Number,
    tags: [String],
    campaign: { type: Schema.Types.ObjectId, ref: 'Campaign' },
    clicks: { type: Number, default: 0 },
    health: { status: Number, ms: Number, at: Date },
  },
  timestamps,
)
linkSchema.index({ owner: 1, createdAt: -1 })
linkSchema.index({ owner: 1, campaign: 1, clicks: -1 })
linkSchema.index({ owner: 1, expires: 1 })
export const Link = model('Link', linkSchema)
const clicks = new Schema({
  owner,
  code: String,
  at: { type: Date, default: Date.now },
  visitor: String,
  country: String,
  region: String,
  device: String,
  browser: String,
  os: String,
  source: String,
})
clicks.index({ owner: 1, at: -1 })
clicks.index({ owner: 1, code: 1, at: -1 })
export const Click = model('Click', clicks)
export const Campaign = model(
  'Campaign',
  new Schema({ owner, name: String, tags: [String] }, timestamps),
)
export const Key = model(
  'ApiKey',
  new Schema(
    {
      owner,
      name: String,
      hash: { type: String, unique: true },
      uses: { type: Number, default: 0 },
      last: Date,
    },
    timestamps,
  ),
)
export const Session = model(
  'RefreshToken',
  new Schema(
    { owner, hash: { type: String, unique: true }, expires: { type: Date, expires: 0 } },
    timestamps,
  ),
)
const event = new Schema({ owner, text: String, read: { type: Boolean, default: false } }, timestamps)
event.index({ owner: 1, createdAt: -1 })
export const Activity = model('Activity', event)
export const Notification = model('Notification', event.clone())
export const Report = model('AbuseReport', new Schema({ code: String, reason: String }, timestamps))
export async function record(
  owner: import('mongoose').Types.ObjectId | undefined,
  text: string,
  notify = false,
) {
  if (!owner) return
  await Activity.create({ owner, text })
  if (notify) await Notification.create({ owner, text })
}
export async function connect() {
  try {
    if (postgres) return await connectPostgres()
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
      ...(process.env.VERCEL === '1' ? { maxPoolSize: 5, maxIdleTimeMS: 60000 } : {}),
    })
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  } catch (error) {
    if (process.env.VERCEL !== '1') throw error
    throw Object.assign(new Error('Database startup failed'), { name: 'DatabaseStartupError' })
  }
}
