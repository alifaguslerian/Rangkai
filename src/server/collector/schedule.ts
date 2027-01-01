import pg from 'pg'
import { collect } from './collect.ts'
import { CollectionError } from './github.ts'

const hour = 3600000

export function collectionState(last: Date | null, now = Date.now()) {
  const age = last ? now - last.getTime() : Infinity
  return { last, retry: age > 24 * hour, warn: age > 72 * hour }
}

// Ambil yang paling lama dari keberhasilan terakhir tiap metrik tiap repo.
// Satu repo yang gagal tidak boleh tertutupi oleh keberhasilan repo lain.
export async function readCollectionState(db: pg.Client) {
  const result = await db.query<{ last: Date | null }>(`
    SELECT CASE WHEN count(*) = count(latest.at) THEN min(latest.at) END AS last
    FROM repositories r CROSS JOIN (VALUES ('views'), ('clones')) AS metric(kind)
    LEFT JOIN (
      SELECT github_repo_id, kind, max(fetched_at) AS at
      FROM collection_runs WHERE success GROUP BY github_repo_id, kind
    ) latest ON latest.github_repo_id = r.github_repo_id AND latest.kind = metric.kind
    WHERE r.visibility = 'public'`)
  return collectionState(result.rows[0].last)
}

export function collectorClient() {
  const value = process.env.DATABASE_URL
  if (!value) throw new CollectionError('DATABASE_URL belum diisi.')
  const url = new URL(value)
  if (!['postgres:', 'postgresql:'].includes(url.protocol))
    throw new CollectionError('Gunakan URL PostgreSQL.')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.searchParams.set('sslmode', 'verify-full')
  const db = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 15000 })
  db.on('error', () => { /* Query berikutnya gagal tanpa mencetak detail koneksi. */ })
  return db
}

// owner-open hanya dipanggil dari server setelah sesi pemilik diverifikasi di Tahap 3.
export async function runCollection(trigger: 'cron' | 'owner-open' | 'manual') {
  const token = process.env.GITHUB_TOKEN
  if (!token) throw new CollectionError('GITHUB_TOKEN belum diisi.')
  // Koneksi terpisah menjaga lock transaksi walau collector commit per metrik.
  const guard = collectorClient()
  const db = collectorClient()
  let lostLock = false
  let closing: Promise<void> | undefined
  function stopWriter() {
    lostLock = true
    closing ??= db.end().catch(() => {})
  }
  try {
    await guard.connect()
    await guard.query('BEGIN')
    const lock = await guard.query("SELECT pg_try_advisory_xact_lock(724611, 1) AS acquired")
    if (!lock.rows[0].acquired) return { status: 'running' } as const
    guard.once('error', stopWriter)
    guard.once('end', stopWriter)
    await db.connect()
    if (trigger === 'owner-open' && !(await readCollectionState(db)).retry)
      return { status: 'fresh' } as const
    const result = await collect(db, token)
    if (lostLock) throw new CollectionError('Koneksi pengunci penarikan terputus.')
    return { status: 'completed', ...result } as const
  } finally {
    guard.off('error', stopWriter)
    guard.off('end', stopWriter)
    await Promise.allSettled([closing ?? db.end(), guard.query('ROLLBACK').finally(() => guard.end())])
  }
}
