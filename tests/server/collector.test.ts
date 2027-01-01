import { afterEach, expect, test, vi } from 'vitest'
import type { Client } from 'pg'
import { collect, safeMessage } from '../../src/server/collector/collect.ts'
import { listPublic, normalize, windowDays } from '../../src/server/collector/github.ts'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
const now = new Date('2026-01-02T00:01:00Z')
const data = { count: 5, uniques: 2, views: [
  { count: 5, uniques: 2, timestamp: '2025-12-31T00:00:00Z' },
] }
const repo = { id: 1, full_name: 'example/one', owner: { id: 7 },
  private: false, visibility: 'public', fork: false, archived: false }

test('tanggal UTC dan nol hanya di dalam jendela yang berhasil ditarik', () => {
  const result = normalize(data, 'views', now)
  expect(result.days).toHaveLength(14)
  expect(result.days[0][0]).toBe('2025-12-20')
  expect(result.days.at(-1)).toEqual(['2026-01-02', { count: 0, uniques: 0 }])
  expect(result.days.at(-3)?.[1].count).toBe(5)
  expect(result.uniques).toBe(2)
})

test('jendela lengkap yang tertinggal tidak ditambahi nol sampai hari ini', () => {
  const dates = windowDays(new Date('2025-12-24T00:00:00Z'))
  const views = dates.map(day => ({ timestamp: day + 'T00:00:00Z', count: 0, uniques: 0 }))
  const result = normalize({ count: 0, uniques: 0, views }, 'views', now)
  expect(result.days.map(([day]) => day)).toEqual(dates)
})

test('respons rusak tidak diubah jadi nol', () => {
  expect(() => normalize(data, 'clones', now)).toThrow()
  expect(() => normalize({ ...data, views: [] }, 'views', now)).toThrow()
})

test('cek pemilik, privasi, fork, pagination dan deduplikasi', async () => {
  const api = vi.fn().mockResolvedValueOnce(Response.json({ id: 7 }))
    .mockResolvedValueOnce(Response.json([repo, { ...repo, id: 2, private: true },
      { ...repo, id: 3, fork: true }, { ...repo, id: 4, visibility: undefined },
      { ...repo, id: 5, owner: { id: 8 } }], { headers: { Link: '<https://example.org>; rel="next"' } }))
    .mockResolvedValueOnce(Response.json([repo, { ...repo, id: 6 }]))
  vi.stubGlobal('fetch', api)
  expect((await listPublic('test')).repos.map(r => r.id)).toEqual([1, 6])
  expect(api.mock.calls[2][0]).toMatch(/^https:\/\/api.github.com\/user\/repos\?.*visibility=public.*page=2$/)
})

test('gagal membaca daftar tidak mengarsipkan repo', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ id: 7 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 })))
  const query = vi.fn()
  await expect(collect({ query } as unknown as Client, 'test')).rejects.toThrow('403')
  expect(query).not.toHaveBeenCalled()
})

test('satu endpoint gagal, tiga lainnya tetap tersimpan tanpa membocorkan rahasia', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const zero = { count: 0, uniques: 0, views: [], clones: [] }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ id: 7 }))
    .mockResolvedValueOnce(Response.json([repo, { ...repo, id: 2, full_name: 'example/two' }]))
    .mockResolvedValueOnce(new Response('secret', { status: 403 }))
    .mockImplementation(async () => Response.json(zero)))
  const query = vi.fn().mockResolvedValue({ rowCount: 0 })
  expect(await collect({ query } as unknown as Client, 'secret')).toEqual({ repos: 2, failed: 1 })
  const runs = query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO collection_runs'))
  expect(runs.map(([,values]) => values[5])).toEqual([false, true, true, true])
  expect(JSON.stringify([error.mock.calls, runs])).not.toContain('secret')
  expect(safeMessage(new Error('secret'))).not.toContain('secret')
  expect(windowDays(now).length).toBe(14)
})
