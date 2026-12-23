import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createApiRouter } from './app.js'
import { ensureSchema } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../dist')
const port = Number(process.env.PORT || 3001)

const app = express()
app.set('trust proxy', 1)
app.use('/api', createApiRouter())

app.use(express.static(distDir))
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'))
})

ensureSchema()
  .then(() => {
    app.listen(port, () => {
      console.log(`Windoole hiring server listening on http://localhost:${port}`)
    })
  })
  .catch((err) => {
    console.error('Failed to initialize PostgreSQL schema:', err)
    process.exit(1)
  })
