// Vercel executes this entry point for /api, /r and /docs on the shared frontend host.
// Load compiled CommonJS server code without starting a separate HTTP listener.
/* eslint-disable @typescript-eslint/no-require-imports */
let initializing
async function initialize() {
  const { connect } = require('../backend/dist/src/models.js')
  const { app } = require('../backend/dist/src/app.js')
  await connect()
  return app
}

module.exports = async function handler(req, res) {
  let app
  try {
    initializing ??= initialize()
    app = await initializing
  } catch (err) {
    initializing = undefined
    console.error(JSON.stringify({ event: 'startup_failed', type: err.name }))
    res.writeHead(503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Retry-After': '15',
    })
    res.end(JSON.stringify({ error: 'LinkPulse is temporarily unavailable. Please try again later.' }))
    return
  }
  return app(req, res)
}
