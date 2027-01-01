import type { Client } from 'pg'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkBackupFolder } from '../../src/server/database/backup-folder.ts'
import { expect, test, vi } from 'vitest'
import { decode, encode, restoreStats, validate } from '../../src/server/database/backup.ts'

test('backup menolak repo aplikasi, repo lain dan worktree', async () => {
  const base = await mkdtemp(join(tmpdir(), 'rakitin-backup-'))
  try {
    const root = join(base, 'app')
    await mkdir(root)
    await expect(checkBackupFolder(root, root)).rejects.toThrow('Rakitin')
    for (const kind of ['repo', 'worktree']) {
      const folder = join(base, kind, 'backups')
      await mkdir(folder, { recursive: true })
      await expect(checkBackupFolder(folder, root)).resolves.toBeTruthy()
      const marker = join(base, kind, '.git')
      if (kind === 'repo') await mkdir(marker)
      else await writeFile(marker, 'gitdir: elsewhere')
      await expect(checkBackupFolder(folder, root)).rejects.toThrow('repo Git')
    }
  } finally {
    await rm(base, { recursive: true, force: true })
  }
})

function sample() {
  return {
    format: 'rakitin-statistics' as const, version: 1 as const,
    createdAt: '2026-12-28T01:00:00Z',
    data: {
      repositories: [{ github_repo_id: '9007199254740993', owner_id: '2', full_name: 'test/one',
        description: null, visibility: 'unknown', verified_at: null, archived: 'false' }],
      traffic_daily: [], traffic_snapshots: [], collection_runs: [],
    },
  }
}

test('JSON gzip mempertahankan bigint dan null', async () => {
  expect(await decode(await encode(sample()))).toEqual(sample())
})

test('tolak gzip terpotong', async () => {
  const compressed = await encode(sample())
  await expect(decode(compressed.subarray(0, -4))).rejects.toThrow()
})

test('database terisi ditolak sebelum membuat tabel atau memasukkan baris', async () => {
  const query = vi.fn(async (sql: string) => ({ rowCount: sql.includes('pg_class') ? 1 : 0 }))
  await expect(restoreStats({ query } as unknown as Client, sample())).rejects.toThrow('harus kosong')
  expect(query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK')
  expect(query.mock.calls.some(([sql]) => /CREATE TABLE|INSERT INTO|COMMIT/.test(sql))).toBe(false)
})

test('tolak format asing, tabel hilang, dan kolom tak dikenal', () => {
  const archive = sample()
  expect(() => validate({ ...archive, version: 2 })).toThrow()
  expect(() => validate({ ...archive, data: {} })).toThrow()
  Object.assign(archive.data.repositories[0], { extra: 'unexpected' })
  expect(() => validate(archive)).toThrow()
})
