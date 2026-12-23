import crypto from 'node:crypto'
import dotenv from 'dotenv'

dotenv.config()

export const ADMIN_COOKIE_NAME = 'windoole_admin_session'
const SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest()
}

export function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256(a), sha256(b))
}

export function getAdminCredentials() {
  const username = process.env.ADMIN_USERNAME?.trim()
  const password = process.env.ADMIN_PASSWORD
  if (!username || !password) {
    return null
  }
  return { username, password }
}

function getSigningKey() {
  const explicitSecret = process.env.ADMIN_SESSION_SECRET?.trim()
  if (explicitSecret) {
    return sha256(explicitSecret)
  }
  const creds = getAdminCredentials()
  if (!creds) {
    return null
  }
  return sha256(`windoole-session:${creds.username}:${creds.password}`)
}

function signPayload(encodedPayload, key) {
  return crypto.createHmac('sha256', key).update(encodedPayload).digest('base64url')
}

export function createSessionToken(username) {
  const key = getSigningKey()
  if (!key) {
    throw new Error('Admin credentials are not configured in environment.')
  }
  const payload = {
    u: username,
    exp: Date.now() + SESSION_TTL_MS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signPayload(encoded, key)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encoded, signature] = parts
  const key = getSigningKey()
  const creds = getAdminCredentials()
  if (!key || !creds) return null

  const expectedSig = signPayload(encoded, key)
  if (!safeEqual(signature, expectedSig)) return null

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (!payload || typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return null
    }
    if (!safeEqual(payload.u || '', creds.username)) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie
  if (!header) return {}
  const cookies = {}
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=')
    if (eqIdx === -1) continue
    const key = part.slice(0, eqIdx).trim()
    const val = part.slice(eqIdx + 1).trim()
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val)
      } catch {
        cookies[key] = val
      }
    }
  }
  return cookies
}

function isHttpsRequest(req) {
  if (req.secure) return true
  const forwardedProto = req.headers?.['x-forwarded-proto']
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https'
  }
  return false
}

export function setSessionCookie(req, res, token) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isHttpsRequest(req)) {
    parts.push('Secure')
  }
  res.setHeader('Set-Cookie', parts.join('; '))
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isHttpsRequest(req)) {
    parts.push('Secure')
  }
  res.setHeader('Set-Cookie', parts.join('; '))
}

export function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req)
  const token = cookies[ADMIN_COOKIE_NAME]
  return verifySessionToken(token)
}

export function requireAdminAuth(req, res, next) {
  const creds = getAdminCredentials()
  if (!creds) {
    return res.status(500).json({
      error: 'Admin credentials are not configured on the server (.env).',
    })
  }
  const session = getAuthenticatedAdmin(req)
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' })
  }
  req.adminUser = session.u
  return next()
}
