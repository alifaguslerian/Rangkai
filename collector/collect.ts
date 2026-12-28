import type { Client } from 'pg'
import { CollectionError, kinds, listPublic, traffic, windowDays } from './github.ts'

export function safeMessage(error: unknown) {
  return error instanceof CollectionError ? error.message : 'Operasi gagal. Cek jaringan dan koneksi database.'
}

async function transaction(db: Client, work: () => Promise<void>) {
  await db.query('BEGIN')
  try {
    await work()
    await db.query('COMMIT')
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}

export async function collect(db: Client, token: string) {
  const checkedAt = new Date()
  const { owner, repos } = await listPublic(token)
  // Hanya rekonsiliasi setelah semua halaman berhasil dibaca.
  await transaction(db, async () => {
    const other = await db.query('SELECT 1 FROM repositories WHERE owner_id <> $1 LIMIT 1', [owner])
    if (other.rowCount) throw new CollectionError('Database terhubung ke pemilik lain.')
    await db.query(`UPDATE repositories SET visibility='unknown', archived=true
      WHERE owner_id=$1 AND visibility='public' AND NOT (github_repo_id=ANY($2::bigint[]))`,
      [owner, repos.map(r => r.id)])
    for (const repo of repos) {
      await db.query(`INSERT INTO repositories
        (github_repo_id,owner_id,full_name,description,visibility,verified_at,archived)
        VALUES ($1,$2,$3,$4,'public',$5,$6)
        ON CONFLICT (github_repo_id) DO UPDATE SET full_name=excluded.full_name,
          description=excluded.description, visibility='public',
          verified_at=excluded.verified_at, archived=excluded.archived`,
        [repo.id, owner, repo.full_name, repo.description, checkedAt, repo.archived])
    }
  })

  let failed = 0
  for (const repo of repos) {
    for (const kind of kinds) {
      const now = new Date()
      const days = windowDays(now)
      const log = (error: string | null, first = days[0], last = days.at(-1)) => db.query(
        `INSERT INTO collection_runs
          (github_repo_id,kind,fetched_at,first_day,last_day,success,error_message)
          VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [repo.id, kind, now, first, last, error === null, error])
      try {
        const result = await traffic(token, repo, kind, now)
        await transaction(db, async () => {
          await db.query(`INSERT INTO traffic_daily (github_repo_id,kind,day,total,uniques)
            SELECT $1,$2,day,total,uniques FROM
              unnest($3::date[],$4::bigint[],$5::bigint[]) AS t(day,total,uniques)
            ON CONFLICT (github_repo_id,day,kind) DO UPDATE SET
              total=greatest(traffic_daily.total,excluded.total),
              uniques=greatest(traffic_daily.uniques,excluded.uniques)`,
            [repo.id, kind, result.days.map(([day]) => day),
              result.days.map(([,r]) => r.count), result.days.map(([,r]) => r.uniques)])
          await db.query(`INSERT INTO traffic_snapshots
            (github_repo_id,kind,fetched_at,total,uniques) VALUES ($1,$2,$3,$4,$5)`,
            [repo.id, kind, now, result.total, result.uniques])
          await log(null, result.days[0][0], result.days.at(-1)![0])
        })
      } catch (error) {
        failed++
        const message = safeMessage(error)
        await log(message)
        console.error(repo.full_name, kind, message)
        if (error instanceof CollectionError && message.startsWith('GitHub HTTP 401')) throw error
      }
    }
  }
  return { repos: repos.length, failed }
}
