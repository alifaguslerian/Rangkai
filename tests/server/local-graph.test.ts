import { afterEach, expect, test, vi } from 'vitest'
import { POST } from '../../src/app/api/owner/graph/[name]/route.ts'
import { isLocalGraphHost, localGraphStatus } from '../../src/server/local-graph.ts'

const mocks = vi.hoisted(() => ({ owner: vi.fn(), project: vi.fn(), run: vi.fn() }))
vi.mock('../../src/server/owner.ts', () => ({ isOwner: mocks.owner }))
vi.mock('../../src/features/project/data.ts', () => ({ getProject: mocks.project }))
vi.mock('../../src/server/local-graph.ts', async original => ({
  ...await original<typeof import('../../src/server/local-graph.ts')>(), runLocalGraph: mocks.run,
}))

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

function post(body: object, origin = 'http://localhost:3000') {
  return POST(new Request('http://localhost:3000/api/owner/graph/demo', {
    method: 'POST', headers: { origin, host: 'localhost:3000', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ name: 'demo' }) })
}

test('akses ke laptop ditutup di production dan untuk folder tak terdaftar', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  expect((await post({ action: 'sync' })).status).toBe(404)
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('VERCEL', '')
  expect(isLocalGraphHost('localhost.evil.example')).toBe(false)
  expect(await localGraphStatus('invalid/../folder')).toBe('unavailable')
  expect((await post({ action: 'connect' }, 'https://example.org')).status).toBe(403)
  expect((await post({ action: 'connect' })).status).toBe(401)
  expect(mocks.run).not.toHaveBeenCalled()
})

test('pemilik hanya dapat memilih aksi, repo berasal dari database', async () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('VERCEL', '')
  mocks.owner.mockResolvedValue(true)
  expect((await post({ action: 'connect', path: '/outside' })).status).toBe(400)
  expect((await post({ action: 'delete' })).status).toBe(400)
  expect((await post({ action: 'sync' })).status).toBe(404)
  mocks.project.mockResolvedValue({ fullName: 'sample/demo' })
  mocks.run.mockResolvedValue({ status: 200, message: 'OK' })
  for (const action of ['connect','sync']) {
    expect((await post({ action })).status).toBe(200)
    expect(mocks.run).toHaveBeenCalledWith('sample/demo', action)
  }
})
