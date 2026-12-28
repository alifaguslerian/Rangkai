import type { Client } from 'pg'
import { expect, test, vi } from 'vitest'
import { decode, encode, restoreStats, validate } from '../database/backup.ts'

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
