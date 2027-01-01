import { afterEach, expect, test, vi } from 'vitest'
import { GET, HEAD } from '../../src/app/api/cron/collect/route.ts'
import { collectionState, runCollection } from '../../src/server/collector/schedule.ts'
import config from '../../vercel.json'

vi.mock(import('../../src/server/collector/schedule.ts'), async original => ({
  ...await original(), runCollection: vi.fn(),
}))
const secret = 'test-only-123456789'
const request = (value?: string) => new Request('http://localhost/api/cron/collect', {
  headers: value ? { authorization: value } : {},
})

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

test('cron 08.00 WIB diatur sekali per hari UTC', () => {
  expect(config.crons).toEqual([{ path: '/api/cron/collect', schedule: '0 1 * * *' }])
})

test('secret hilang, salah, atau sama dengan token GitHub tidak memicu collector', async () => {
  vi.stubEnv('CRON_SECRET', undefined)
  expect((await GET(request('Bearer undefined'))).status).toBe(503)
  vi.stubEnv('CRON_SECRET', secret)
  expect((await GET(request())).status).toBe(401)
  expect((await GET(request('Bearer ' + secret.slice(1) + '0'))).status).toBe(401)
  expect(HEAD().status).toBe(405)
  vi.stubEnv('GITHUB_TOKEN', secret)
  expect((await GET(request('Bearer ' + secret))).status).toBe(503)
  expect(runCollection).not.toHaveBeenCalled()
})

test('respons sukses, konflik, kegagalan parsial dan error tidak membawa data', async () => {
  vi.stubEnv('CRON_SECRET', secret)
  vi.mocked(runCollection)
    .mockResolvedValueOnce({ status: 'completed', repos: 1, failed: 0 })
    .mockResolvedValueOnce({ status: 'running' })
    .mockResolvedValueOnce({ status: 'completed', repos: 1, failed: 1 })
    .mockRejectedValueOnce(new Error(secret))
  for (const code of [204, 409, 502, 503]) {
    const response = await GET(request('Bearer ' + secret))
    expect(response.status).toBe(code)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(await response.text()).toBe('')
  }
  expect(runCollection).toHaveBeenCalledWith('cron')
})

test('coba ulang setelah 24 jam dan peringatan setelah 3 hari', () => {
  const last = new Date(0)
  const day = 86400000
  expect(collectionState(last, day).retry).toBe(false)
  expect(collectionState(last, day + 1).retry).toBe(true)
  expect(collectionState(last, 3 * day).warn).toBe(false)
  expect(collectionState(last, 3 * day + 1).warn).toBe(true)
  expect(collectionState(null)).toMatchObject({ retry: true, warn: true })
})
