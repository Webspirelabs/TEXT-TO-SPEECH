require('dotenv').config()
const express = require('express')
const cors = require('cors')
const rateLimit = require('express-rate-limit')
const ttsRoutes = require('./routes/ttsRoutes')

const app = express()
const port = process.env.PORT || 5000

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '32kb' }))
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }),
)
app.use('/api', ttsRoutes)

app.use((error, req, res, next) => {
  const status = error.status || 500
  res.status(status).json({
    success: false,
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_SERVER_ERROR',
  })
})

app.listen(port, () => {
  console.log(`Text-to-Speech server listening at http://localhost:${port}`)
})
