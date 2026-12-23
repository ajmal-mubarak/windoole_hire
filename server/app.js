import express from 'express'
import multer from 'multer'
import {
  clearSessionCookie,
  createSessionToken,
  getAdminCredentials,
  getAuthenticatedAdmin,
  requireAdminAuth,
  safeEqual,
  setSessionCookie,
} from './auth.js'
import { ensureSchema, pool } from './db.js'

const VALID_STATUSES = new Set(['new', 'reviewed', 'shortlisted', 'rejected'])
const ALLOWED_CV_EXTS = /\.(pdf|doc|docx)$/i
const ALLOWED_PHOTO_EXTS = /\.(jpe?g|png|webp|gif)$/i

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 4 * 1024 * 1024, // 4MB max per file (safe for Vercel 4.5MB body limit)
  },
})

function sanitizeFilename(filename = 'file') {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_')
}

function formatDbError(err, fallback) {
  if (
    err?.code === 'ENOTFOUND' &&
    typeof err?.hostname === 'string' &&
    err.hostname.startsWith('db.') &&
    err.hostname.endsWith('.supabase.co')
  ) {
    return `Cannot reach ${err.hostname} (Supabase direct connections are IPv6-only and your network has no IPv6 route). Replace DATABASE_URL in .env with Supabase's Session Pooler (IPv4) connection string and restart the server.`
  }
  return fallback
}

export function createApiRouter() {
  const router = express.Router()
  router.use(express.json({ limit: '1mb' }))

  router.get('/health', async (_req, res) => {
    try {
      await ensureSchema()
      await pool.query('SELECT 1')
      res.json({ ok: true, database: 'connected' })
    } catch (err) {
      console.error('Database health check failed:', err)
      res.status(500).json({ ok: false, error: err.message })
    }
  })

  router.get('/admin/session', (req, res) => {
    const session = getAuthenticatedAdmin(req)
    res.json({
      authenticated: Boolean(session),
      username: session?.u || null,
    })
  })

  router.post('/admin/login', (req, res) => {
    const creds = getAdminCredentials()
    if (!creds) {
      return res.status(500).json({
        error: 'Admin credentials are not configured on the server (.env).',
      })
    }

    const username = String(req.body?.username || '').trim()
    const password = String(req.body?.password || '')

    if (
      !username ||
      !password ||
      !safeEqual(username, creds.username) ||
      !safeEqual(password, creds.password)
    ) {
      return res.status(401).json({ error: 'Invalid username or password.' })
    }

    const token = createSessionToken(creds.username)
    setSessionCookie(req, res, token)
    return res.json({ ok: true, username: creds.username })
  })

  router.post('/admin/logout', (req, res) => {
    clearSessionCookie(req, res)
    res.json({ ok: true })
  })

  router.get('/applications', requireAdminAuth, async (req, res) => {
    try {
      await ensureSchema()
      const { search = '', working = 'all', status = 'all' } = req.query

      const conditions = []
      const params = []

      if (working === 'yes') {
        params.push(true)
        conditions.push(`currently_working = $${params.length}`)
      } else if (working === 'no') {
        params.push(false)
        conditions.push(`currently_working = $${params.length}`)
      }

      if (status !== 'all' && VALID_STATUSES.has(String(status))) {
        params.push(String(status))
        conditions.push(`status = $${params.length}`)
      }

      const trimmedSearch = String(search).trim()
      if (trimmedSearch) {
        params.push(`%${trimmedSearch}%`)
        const idx = params.length
        conditions.push(
          `(name ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx} OR COALESCE(current_education, '') ILIKE $${idx})`,
        )
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

      const result = await pool.query(
        `
        SELECT
          id,
          name,
          email,
          phone,
          currently_working,
          current_education,
          cv_filename,
          cv_mime_type,
          cv_size,
          (photo_data IS NOT NULL) AS has_photo,
          photo_filename,
          status,
          admin_notes,
          created_at
        FROM applications
        ${whereClause}
        ORDER BY created_at DESC
        `,
        params,
      )

      res.json({ applications: result.rows })
    } catch (err) {
      console.error('Failed to fetch applications:', err)
      res.status(500).json({
        error: formatDbError(err, 'Failed to load applications from database.'),
      })
    }
  })

  router.post(
    '/applications',
    upload.fields([
      { name: 'cv', maxCount: 1 },
      { name: 'photo', maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        await ensureSchema()

        const name = String(req.body.name || '').trim()
        const email = String(req.body.email || '').trim()
        const phone = String(req.body.phone || '').trim()
        const workingRaw = String(req.body.currentlyWorking || '').toLowerCase()
        const currentEducation = String(req.body.currentEducation || '').trim()

        if (!name || name.length < 2) {
          return res.status(400).json({ error: 'Please enter your full name.' })
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Please enter a valid email address.' })
        }
        if (!phone || phone.replace(/\D/g, '').length < 7) {
          return res.status(400).json({ error: 'Please enter a valid phone number.' })
        }
        if (workingRaw !== 'yes' && workingRaw !== 'no') {
          return res
            .status(400)
            .json({ error: 'Please indicate whether you are currently working.' })
        }

        const currentlyWorking = workingRaw === 'yes'
        if (!currentlyWorking && !currentEducation) {
          return res
            .status(400)
            .json({ error: 'Please enter your current education details.' })
        }

        const cvFile = req.files?.cv?.[0]
        if (!cvFile) {
          return res.status(400).json({ error: 'Please upload your CV / Resume.' })
        }
        if (!ALLOWED_CV_EXTS.test(cvFile.originalname)) {
          return res
            .status(400)
            .json({ error: 'CV must be a PDF, DOC, or DOCX file.' })
        }

        const photoFile = req.files?.photo?.[0] || null
        if (photoFile && !ALLOWED_PHOTO_EXTS.test(photoFile.originalname)) {
          return res
            .status(400)
            .json({ error: 'Photo must be a JPG, PNG, WEBP, or GIF image.' })
        }

        const insertResult = await pool.query(
          `
          INSERT INTO applications (
            name,
            email,
            phone,
            currently_working,
            current_education,
            cv_filename,
            cv_mime_type,
            cv_size,
            cv_data,
            photo_filename,
            photo_mime_type,
            photo_data
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING
            id,
            name,
            email,
            phone,
            currently_working,
            current_education,
            cv_filename,
            cv_mime_type,
            cv_size,
            (photo_data IS NOT NULL) AS has_photo,
            photo_filename,
            status,
            admin_notes,
            created_at
          `,
          [
            name,
            email,
            phone,
            currentlyWorking,
            currentlyWorking ? null : currentEducation,
            sanitizeFilename(cvFile.originalname),
            cvFile.mimetype || 'application/pdf',
            cvFile.size,
            cvFile.buffer,
            photoFile ? sanitizeFilename(photoFile.originalname) : null,
            photoFile ? photoFile.mimetype : null,
            photoFile ? photoFile.buffer : null,
          ],
        )

        res.status(201).json({ application: insertResult.rows[0] })
      } catch (err) {
        console.error('Failed to submit application:', err)
        res.status(500).json({
          error: formatDbError(err, 'Failed to submit application. Please try again.'),
        })
      }
    },
  )

  router.get('/applications/:id/cv', requireAdminAuth, async (req, res) => {
    try {
      await ensureSchema()
      const { id } = req.params
      const result = await pool.query(
        'SELECT cv_filename, cv_mime_type, cv_data FROM applications WHERE id = $1',
        [id],
      )
      const row = result.rows[0]
      if (!row) {
        return res.status(404).json({ error: 'CV not found.' })
      }
      const disposition = req.query.download === '1' ? 'attachment' : 'inline'
      res.setHeader('Content-Type', row.cv_mime_type || 'application/pdf')
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${sanitizeFilename(row.cv_filename)}"`,
      )
      res.send(row.cv_data)
    } catch (err) {
      console.error('Failed to stream CV:', err)
      res.status(500).json({ error: 'Failed to load CV.' })
    }
  })

  router.get('/applications/:id/photo', requireAdminAuth, async (req, res) => {
    try {
      await ensureSchema()
      const { id } = req.params
      const result = await pool.query(
        'SELECT photo_filename, photo_mime_type, photo_data FROM applications WHERE id = $1',
        [id],
      )
      const row = result.rows[0]
      if (!row || !row.photo_data) {
        return res.status(404).json({ error: 'Photo not found.' })
      }
      res.setHeader('Content-Type', row.photo_mime_type || 'image/jpeg')
      res.setHeader('Cache-Control', 'private, no-store')
      res.send(row.photo_data)
    } catch (err) {
      console.error('Failed to stream photo:', err)
      res.status(500).json({ error: 'Failed to load photo.' })
    }
  })

  router.patch('/applications/:id', requireAdminAuth, async (req, res) => {
    try {
      await ensureSchema()
      const { id } = req.params
      const { status, admin_notes } = req.body || {}

      const updates = []
      const params = []

      if (status !== undefined) {
        if (!VALID_STATUSES.has(status)) {
          return res.status(400).json({ error: 'Invalid status value.' })
        }
        params.push(status)
        updates.push(`status = $${params.length}`)
      }

      if (admin_notes !== undefined) {
        params.push(String(admin_notes))
        updates.push(`admin_notes = $${params.length}`)
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update.' })
      }

      params.push(id)
      const result = await pool.query(
        `
        UPDATE applications
        SET ${updates.join(', ')}
        WHERE id = $${params.length}
        RETURNING
          id,
          name,
          email,
          phone,
          currently_working,
          current_education,
          cv_filename,
          cv_mime_type,
          cv_size,
          (photo_data IS NOT NULL) AS has_photo,
          photo_filename,
          status,
          admin_notes,
          created_at
        `,
        params,
      )

      if (!result.rows[0]) {
        return res.status(404).json({ error: 'Application not found.' })
      }

      res.json({ application: result.rows[0] })
    } catch (err) {
      console.error('Failed to update application:', err)
      res.status(500).json({ error: 'Failed to update application.' })
    }
  })

  router.delete('/applications/:id', requireAdminAuth, async (req, res) => {
    try {
      await ensureSchema()
      const { id } = req.params
      const result = await pool.query(
        'DELETE FROM applications WHERE id = $1 RETURNING id',
        [id],
      )
      if (!result.rows[0]) {
        return res.status(404).json({ error: 'Application not found.' })
      }
      res.json({ deleted: true, id })
    } catch (err) {
      console.error('Failed to delete application:', err)
      res.status(500).json({ error: 'Failed to delete application.' })
    }
  })

  // Multer error handler
  router.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Uploaded file exceeds the 4 MB limit.' })
      }
      return res.status(400).json({ error: err.message })
    }
    console.error('API error:', err)
    res.status(500).json({ error: 'Unexpected server error.' })
  })

  return router
}
