// Vercel executes this entry point for /api, /r and /docs on the shared frontend host.
/* eslint-disable @typescript-eslint/no-require-imports */
let initializing
async function initialize() {
  const { connect } = require('../backend/dist/src/models.js')
  const { app } = require('../backend/dist/src/app.js')
  await connect()
  return app
}

module.exports = async function handler(req, res) {
  const health = req.url.split('?')[0] === '/api/health'
  if (health) {
    res.setHeader('Cache-Control', 'no-store')
    if (process.env.VERCEL_GIT_COMMIT_SHA)
      res.setHeader('X-LinkPulse-Revision', process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 12))
  }
  let app
  try {
    initializing ??= initialize()
    app = await initializing
  } catch (err) {
    initializing = undefined
    // Never serialize driver errors, connection strings or server-side settings.
    const reason =
      err.name === 'ConfigurationError'
        ? 'configuration'
        : err.name === 'DatabaseStartupError'
          ? 'database'
          : 'runtime'
    console.error(JSON.stringify({ event: 'startup_failed', reason, type: err.name }))
    res.writeHead(503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Retry-After': '15',
    })
    const error = 'LinkPulse is temporarily unavailable. Please try again later.'
    res.end(JSON.stringify(health ? { ok: false, reason, error } : { error }))
    return
  }
  return app(req, res)
}
