import { scryptSync } from 'node:crypto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { POST } from '../../src/app/api/owner/[action]/route.ts'
import { isOwner } from '../../src/server/owner.ts'

const stubs = vi.hoisted(() => ({
  query: vi.fn(), collect: vi.fn(), get: vi.fn(), set: vi.fn(), export: vi.fn(),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: stubs.get, set: stubs.set }) }))
vi.mock('../../src/server/collector/schedule.ts', () => ({
  collectorClient: () => ({ connect: vi.fn(), query: stubs.query, end: vi.fn() }),
  runCollection: stubs.collect,
}))
vi.mock('../../src/server/database/backup.ts', () => ({
  exportStats: stubs.export, encode: async () => Buffer.from([31, 139]),
}))

const password = 'example-test-only'
const salt = Buffer.alloc(16)
const key = scryptSync(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
const hash = 'scrypt-v1:' + salt.toString('hex') + ':' + key.toString('hex')
const site = 'https://example.org'
function post(action: string, value = password, origin = site) {
  return POST(new Request(site + '/api/owner/' + action, {
    method: 'POST', body: JSON.stringify({ password: value }),
    headers: { 'content-type': 'application/json', origin },
  }), { params: Promise.resolve({ action }) })
}

beforeEach(() => {
  vi.stubEnv('OWNER_PASSWORD_HASH', hash)
  stubs.query.mockResolvedValue({ rowCount: 1 })
})
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

test('tanpa sesi atau konfigurasi, data dan tindakan pemilik tetap tertutup', async () => {
  for (const action of ['backup', 'collect', 'retry']) {
    expect((await post(action)).status).toBe(401)
  }
  expect(stubs.collect).not.toHaveBeenCalled()
  expect(stubs.export).not.toHaveBeenCalled()
  vi.stubEnv('OWNER_PASSWORD_HASH', undefined)
  expect((await post('login')).status).toBe(503)
  expect(stubs.query).not.toHaveBeenCalled()
})

test('tolak asal berbeda, kata sandi salah, dan percobaan berlebih', async () => {
  expect((await post('login', password, 'https://elsewhere.org')).status).toBe(403)
  expect(stubs.query).not.toHaveBeenCalled()
  expect((await post('login', 'incorrect')).status).toBe(401)
  stubs.query.mockResolvedValueOnce({ rowCount: 0 })
  expect((await post('login')).status).toBe(429)
  expect(stubs.set).not.toHaveBeenCalled()
})

test('sesi acak, hanya digest di server, akses terautentikasi dan logout', async () => {
  const result = await post('login')
  expect(result.status).toBe(200)
  const [, value, options] = stubs.set.mock.calls[0]
  expect(options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' })
  expect(value).toMatch(/^[0-9a-f]{64}$/)
  expect(JSON.stringify(stubs.query.mock.calls)).not.toContain(value)
  stubs.get.mockReturnValue({ value })
  expect(await isOwner()).toBe(true)
  stubs.collect.mockResolvedValue({ status: 'fresh' })
  expect((await post('retry')).status).toBe(200)
  expect(stubs.collect).toHaveBeenCalledWith('owner-open')
  stubs.export.mockResolvedValue({ createdAt: '2026-12-28T01:00:00.000Z' })
  const file = await post('backup')
  expect(file.headers.get('Content-Type')).toBe('application/gzip')
  expect(file.headers.get('Cache-Control')).toContain('no-store')
  expect((await post('logout')).status).toBe(200)
  expect(stubs.set.mock.calls.at(-1)?.[2].maxAge).toBe(0)
  stubs.query.mockResolvedValue({ rowCount: 0 })
  expect(await isOwner()).toBe(false)
})
