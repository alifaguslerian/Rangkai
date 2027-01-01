import { afterEach, expect, test, vi } from 'vitest'
import { fetchProject } from '../../src/features/project/github.ts'

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
const repo = { id: 12, private: false, visibility: 'public' }
const sha = 'a'.repeat(40)
const treeSha = 'b'.repeat(40)
const blobSha = 'c'.repeat(40)
const commit = { sha, commit: { tree: { sha: treeSha }, committer: { date: '2026-01-01T00:00:00Z' } } }
const file = { type: 'blob', mode: '100644', size: 10, sha: blobSha }

test('tolak pengunjung untuk repo privat, ID berbeda, status tidak jelas, dan repo hilang', async () => {
  for (const data of [{ ...repo, private: true }, { ...repo, id: 1 }, { ...repo, visibility: null }, null]) {
    const api = vi.fn().mockResolvedValue(data ? Response.json(data) : new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', api)
    expect(await fetchProject('demo/test', false, '12')).toBeNull()
    expect(api).toHaveBeenCalledTimes(1)
  }
})

test('repo kosong tetap bisa ditampilkan', async () => {
  const api = vi.fn().mockResolvedValueOnce(Response.json(repo)).mockResolvedValueOnce(new Response(null, { status: 409 }))
  vi.stubGlobal('fetch', api)
  expect(await fetchProject('demo/test', false, '12')).toMatchObject({ sha: '', readme: null, folders: [] })
})

test('data privat hanya diambil dengan token pemilik dan tanpa cache', async () => {
  vi.stubEnv('GITHUB_TOKEN', 'test-secret')
  const api = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.headers).toHaveProperty('Authorization', 'Bearer test-secret')
    expect(options.cache).toBe('no-store')
    if (url.endsWith('/demo/test')) return Response.json({ id: 12, private: true, visibility: 'private' })
    if (url.endsWith('/commits?per_page=1')) return Response.json([commit])
    if (url.endsWith('/languages')) return Response.json({})
    if (url.endsWith('?recursive=1')) return Response.json({
      tree: [{ ...file, path: 'README.md', size: 600_000 }],
    })
    throw Error('File terlalu besar tidak boleh diambil')
  })
  vi.stubGlobal('fetch', api)
  expect(await fetchProject('demo/test', true, '12')).toMatchObject({ sha, partial: true, readme: null })
  expect(api).toHaveBeenCalledTimes(4)
})

test('tree dan blob dikunci ke commit, hanya manifest dan README yang diambil', async () => {
  vi.stubEnv('GITHUB_TOKEN', 'test-secret')
  const api = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.headers).not.toHaveProperty('Authorization')
    if (url.endsWith('/demo/test')) return Response.json(repo)
    if (url.endsWith('/commits?per_page=1')) return Response.json([commit])
    if (url.endsWith('/languages')) return Response.json({ TypeScript: 123 })
    if (url.endsWith('/git/trees/' + treeSha + '?recursive=1')) return Response.json({ tree: [
      { path: 'src/app', type: 'tree' },
      { ...file, path: 'README.md' }, { ...file, path: 'src/package.json' },
      { ...file, path: '.env' }, { ...file, path: '../package.json' },
      { ...file, path: 'vendor/composer.json' }, { ...file, path: 'go.mod', mode: '120000' },
    ] })
    if (url.endsWith('/git/blobs/' + blobSha)) return Response.json({ encoding: 'base64', content: 'e30=' })
    throw Error('URL tidak terduga')
  })
  vi.stubGlobal('fetch', api)
  expect(await fetchProject('demo/test', false, '12')).toEqual({
    sha, committedAt: commit.commit.committer.date, folders: ['src/app'], languages: ['TypeScript'],
    readme: '{}', readmePath: 'README.md', manifests: { 'src/package.json': '{}' }, partial: false,
  })
  expect(api).toHaveBeenCalledTimes(6)
})
