import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { collect, safeMessage } from './collect.ts'
import { CollectionError } from './github.ts'

async function main() {
  const { DATABASE_URL, GITHUB_TOKEN } = process.env
  if (!DATABASE_URL || !GITHUB_TOKEN) {
    throw new CollectionError('Lengkapi DATABASE_URL dan GITHUB_TOKEN di .env lokal.')
  }
  const url = new URL(DATABASE_URL)
  if (!['postgres:', 'postgresql:'].includes(url.protocol))
    throw new CollectionError('Gunakan URL PostgreSQL.')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.searchParams.set('sslmode', 'verify-full')
  const db = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 15000 })
  db.on('error', () => { process.exitCode = 1 })
  try {
    await db.connect()
    const schema = await readFile(new URL('../database/001-traffic.sql', import.meta.url), 'utf8')
    await db.query(schema)
    const { repos, failed } = await collect(db, GITHUB_TOKEN)
    console.log('Repo public non-fork:', repos, '| Penarikan berhasil:', repos * 2 - failed,
      '| Gagal:', failed)
    if (failed) process.exitCode = 1
  } finally {
    await db.end()
  }
}

main().catch(error => {
  console.error(safeMessage(error))
  process.exitCode = 1
})
