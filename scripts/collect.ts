import { readFile } from 'node:fs/promises'
import { safeMessage } from '../src/server/collector/collect.ts'
import { collectorClient, runCollection } from '../src/server/collector/schedule.ts'
import { CollectionError } from '../src/server/collector/github.ts'

async function main() {
  const { DATABASE_URL, GITHUB_TOKEN } = process.env
  if (!DATABASE_URL || !GITHUB_TOKEN) {
    throw new CollectionError('Lengkapi DATABASE_URL dan GITHUB_TOKEN di .env lokal.')
  }
  const db = collectorClient()
  try {
    await db.connect()
    const schema = await readFile(new URL('../database/001-traffic.sql', import.meta.url), 'utf8')
    await db.query(schema)
  } finally {
    await db.end()
  }
  const result = await runCollection('manual')
  if (result.status !== 'completed') throw new CollectionError('Penarikan lain masih berjalan.')
  const { repos, failed } = result
  console.log('Repo public non-fork:', repos, '| Penarikan berhasil:', repos * 2 - failed,
    '| Gagal:', failed)
  if (failed) process.exitCode = 1
}

main().catch(error => {
  console.error(safeMessage(error))
  process.exitCode = 1
})
