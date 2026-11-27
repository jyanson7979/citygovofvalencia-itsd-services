import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import type { ErrorRequestHandler } from 'express'
import { pool } from './db.js'
import { adminBorrowRequests } from './routes/adminBorrowRequests.js'
import { adminServiceRequests } from './routes/adminServiceRequests.js'
import { adminUsers } from './routes/adminUsers.js'
import { authRoutes } from './routes/auth.js'
import { borrowRequests } from './routes/borrowRequests.js'
import { borrowSlips } from './routes/borrowSlips.js'
import { lookups } from './routes/lookups.js'
import { serviceRequests } from './routes/serviceRequests.js'
import { track } from './routes/track.js'

const app = express()

const origins = (process.env.CORS_ORIGIN ?? '').split(',').map((o) => o.trim()).filter(Boolean)
app.use(cors({ origin: origins.includes('*') ? true : origins }))
app.use(express.json({ limit: '100kb' }))

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok' })
  } catch {
    res.status(503).json({ status: 'database unavailable' })
  }
})
app.use('/api', lookups)
app.use('/api/service-requests', serviceRequests)
app.use('/api/borrow-slips', borrowSlips)
app.use('/api/borrow-requests', borrowRequests)
app.use('/api/track', track)
app.use('/api/auth', authRoutes)
app.use('/api/admin/service-requests', adminServiceRequests)
app.use('/api/admin/borrow-requests', adminBorrowRequests)
app.use('/api/admin', adminUsers)

app.use((_req, res) => res.status(404).json({ message: 'Not found.' }))

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Invalid JSON.' })
    return
  }
  console.error(err)
  res.status(500).json({ message: 'Something went wrong on the server.' })
}
app.use(errorHandler)

// On Vercel the app runs as a serverless function (see api/index.js), so it must not listen on a port.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 4000
  app.listen(port, () => console.log(`API listening on http://localhost:${port}`))
}

export default app
