process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/linkpulse_test_' + process.pid
process.env.REDIS_URL = 'redis://127.0.0.1:6379'
process.env.APP_URL = 'http://localhost:5173'
process.env.TRUST_PROXY = '0'

if (process.env.TEST_POSTGRES_URL) {
  process.env.DATABASE_URL = process.env.TEST_POSTGRES_URL
  process.env.MONGO_URI = ''
}
