import { app } from './app'
import { connect } from './models'
import { log } from './config'
const port = Number(process.env.PORT || 4000)
connect()
  .then(() => app.listen(port, '0.0.0.0', () => log.info({ port }, 'LinkPulse ready')))
  .catch(() => {
    log.error('Database connection failed. Check MONGO_URI.')
    process.exit(1)
  })
