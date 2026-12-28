import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import type { Client } from 'pg'
import { collectorClient } from '../collector/schedule.ts'

const production = process.env.NODE_ENV === 'production'
const cookieName = production ? '__Host-rakitin' : 'rakitin'
const lifetime = 7 * 24 * 3600
const cookieOptions = { path: '/', httpOnly: true, secure: production, sameSite: 'lax' as const }

export async function withOwnerDb<T>(use: (db: Client) => Promise<T>) {
  const db = collectorClient()
  try {
    await db.connect()
    return await use(db)
  } finally {
    await db.end()
  }
}

function configuredHash() {
  const value = process.env.OWNER_PASSWORD_HASH
  return value && /^scrypt-v1:[0-9a-f]{32}:[0-9a-f]{64}$/.test(value) ? value : null
}

// Mengganti password juga membatalkan sesi lama.
function digest(token: string, hash: string) {
  return createHmac('sha256', hash).update(token).digest('hex')
}

async function sessionId() {
  const hash = configuredHash()
  const token = (await cookies()).get(cookieName)?.value
  return hash && token && /^[a-f0-9]{64}$/.test(token) ? digest(token, hash) : null
}

export async function isOwner(): Promise<boolean> {
  const id = await sessionId()
  if (!id) return false
  try {
    return await withOwnerDb(async db => {
      const result = await db.query(
        'SELECT 1 FROM owner_sessions WHERE session_digest = $1 AND expires_at > now()', [id])
      return result.rowCount === 1
    })
  } catch {
    return false
  }
}

async function matches(password: string, hash: string) {
  const [, salt, expected] = hash.split(':')
  const actual = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, Buffer.from(salt, 'hex'), 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key))
  })
  return timingSafeEqual(actual, Buffer.from(expected, 'hex'))
}

export async function login(password: string) {
  const hash = configuredHash()
  if (!hash) return 'unavailable'
  return withOwnerDb(async db => {
    // Reservasi atomik sebelum scrypt agar permintaan serentak tetap dibatasi.
    const slot = await db.query(`
      INSERT INTO owner_login_limit AS prev (singleton, started_at, attempts)
      VALUES (true, now(), 1)
      ON CONFLICT (singleton) DO UPDATE SET
        attempts = CASE WHEN prev.started_at <= now() - interval '5 minutes'
          THEN 1 ELSE prev.attempts + 1 END,
        started_at = CASE WHEN prev.started_at <= now() - interval '5 minutes'
          THEN now() ELSE prev.started_at END
      WHERE prev.attempts < 10 OR prev.started_at <= now() - interval '5 minutes'
      RETURNING attempts`)
    if (!slot.rowCount) return 'limited'
    if (!await matches(password, hash)) return 'invalid'
    const token = randomBytes(32).toString('hex')
    await db.query('DELETE FROM owner_sessions WHERE expires_at <= now()')
    await db.query(`INSERT INTO owner_sessions(session_digest, expires_at)
      VALUES ($1, now() + $2 * interval '1 second')`, [digest(token, hash), lifetime])
    const jar = await cookies()
    jar.set(cookieName, token, { ...cookieOptions, maxAge: lifetime })
    return 'ok'
  })
}

export async function logout() {
  const id = await sessionId()
  if (id) await withOwnerDb(db => db.query('DELETE FROM owner_sessions WHERE session_digest=$1', [id]))
  const jar = await cookies()
  jar.set(cookieName, '', { ...cookieOptions, maxAge: 0 })
}
