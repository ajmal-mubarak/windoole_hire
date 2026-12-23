import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config()

const { Pool } = pg

/**
 * Safely build pg Pool config from DATABASE_URL, tolerating unencoded '@'
 * characters in passwords by splitting on the last '@' before host:port.
 */
function buildPoolConfig() {
  const rawUrl = process.env.DATABASE_URL
  if (!rawUrl) {
    throw new Error('DATABASE_URL environment variable is not set')
  }

  let config
  try {
    // Try standard URL parsing first
    const parsed = new URL(rawUrl)
    config = {
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      host: parsed.hostname,
      port: Number(parsed.port || 5432),
      database: parsed.pathname.replace(/^\//, '') || 'postgres',
    }
  } catch {
    // Fallback if password contains raw '@'
    const withoutProto = rawUrl.replace(/^postgres(?:ql)?:\/\//, '')
    const lastAt = withoutProto.lastIndexOf('@')
    const creds = withoutProto.slice(0, lastAt)
    const hostPart = withoutProto.slice(lastAt + 1)
    const firstColon = creds.indexOf(':')
    const user = creds.slice(0, firstColon)
    const password = creds.slice(firstColon + 1)
    const [hostPort, dbName] = hostPart.split('/')
    const [host, port] = hostPort.split(':')
    config = {
      user,
      password,
      host,
      port: Number(port || 5432),
      database: dbName || 'postgres',
    }
  }

  const isLocal =
    config.host === 'localhost' ||
    config.host === '127.0.0.1' ||
    config.host === '::1'

  return {
    ...config,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  }
}

export const pool = new Pool(buildPoolConfig())

let initPromise = null

export async function ensureSchema() {
  if (!initPromise) {
    initPromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS applications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          currently_working BOOLEAN NOT NULL,
          current_education TEXT,
          cv_filename TEXT NOT NULL,
          cv_mime_type TEXT NOT NULL,
          cv_size INTEGER NOT NULL,
          cv_data BYTEA NOT NULL,
          photo_filename TEXT,
          photo_mime_type TEXT,
          photo_data BYTEA,
          status TEXT NOT NULL DEFAULT 'new',
          admin_notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_applications_created_at
          ON applications (created_at DESC);
      `)
      .catch((err) => {
        initPromise = null
        throw err
      })
  }
  return initPromise
}
