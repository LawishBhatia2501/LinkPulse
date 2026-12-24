import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const baseURL = 'http://127.0.0.1:4311'
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: {
    baseURL,
    launchOptions: { executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined },
  },
  webServer: {
    command: 'npm start',
    url: baseURL + '/api/health',
    env: {
      PORT: '4311',
      APP_URL: baseURL,
      MONGO_URI: process.env.TEST_POSTGRES_URL ? '' : 'mongodb://127.0.0.1:27017/linkpulse_e2e',
      DATABASE_URL: process.env.TEST_POSTGRES_URL || '',
      NODE_ENV: 'test',
      REDIS_URL: 'redis://127.0.0.1:6379',
    },
  },
})
