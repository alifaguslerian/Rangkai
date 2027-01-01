import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import pg from 'pg'
import { beforeEach, expect, test, vi } from 'vitest'
import { GET } from '../../src/app/api/graph/[name]/route.ts'
import { readGraph } from '../../src/features/graph/data.ts'

const mocks = vi.hoisted(() => ({ owner: vi.fn(), query: vi.fn(), access: vi.fn() }))
vi.mock('../../src/server/owner.ts', () => ({
  isOwner: mocks.owner,
  withOwnerDb: mocks.access,
}))
beforeEach(() => {
  vi.resetAllMocks()
  mocks.owner.mockResolvedValue(true)
  mocks.access.mockImplementation(fn => fn({ query: mocks.query }))
})

const sha = 'a'.repeat(40)
function archive(count: number) {
  return gzipSync(JSON.stringify({
    graph: { schema_version: 1 }, built_at_commit: sha,
    nodes: Array.from({ length: count }, (_, i) => ({
      id: String(i), label: 'Halaman “awal”', kind: 'app', community: 0, source_file: 'src/page.ts',
    })),
    links: [{ source: '0', target: '1', relation: 'calls', source_file: 'hidden.ts' }],
    documents: { README: 'hidden' }, dependencies: [{ name: 'hidden' }],
  }))
}
const get = () => GET(new Request('http://localhost/api/graph/sample'), {
  params: Promise.resolve({ name: 'sample' }),
})

test('pengunjung selalu menerima 404 sebelum mengakses tabel graph', async () => {
  mocks.owner.mockResolvedValue(false)
  const response = await get()
  expect(response.status).toBe(404)
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  expect(await response.text()).toBe('')
  expect(mocks.access).not.toHaveBeenCalled()
})

test('pemilik bisa membedakan repo hilang, graph kosong, dan snapshot rusak', async () => {
  mocks.query.mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [{ full_name: 'demo/sample', commit_sha: null, payload_gzip: null }] })
    .mockResolvedValueOnce({ rows: [{ full_name: 'demo/sample', commit_sha: sha, payload_gzip: Buffer.from('!') }] })
  expect((await get()).status).toBe(404)
  expect((await get()).status).toBe(204)
  expect((await get()).status).toBe(503)
})

test('JSON dikirim bertahap tanpa menyertakan dokumen atau dependensi', async () => {
  mocks.query.mockResolvedValue({ rows: [{ full_name: 'demo/sample', commit_sha: sha, payload_gzip: archive(1000) }] })
  const response = await get()
  expect(response.status).toBe(200)
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  const chunks: Uint8Array[] = []
  const reader = response.body!.getReader()
  for (;;) {
    const result = await reader.read()
    if (result.done) break
    chunks.push(result.value)
  }
  expect(chunks.length).toBeGreaterThan(1)
  const text = Buffer.concat(chunks).toString()
  expect(text).not.toContain('hidden')
  const graph = JSON.parse(text)
  expect(graph.nodes).toHaveLength(1000)
  expect(graph.nodes[0]).toMatchObject({ label: 'Halaman “awal”', source_location: '', community_name: '', community: 0 })
  expect(graph.links).toEqual([{ source: '0', target: '1', relation: 'calls', confidence: '' }])
})

test.skipIf(!process.env.RAKITIN_TEST_URL)('pilih commit terbaru walau snapshot lama datang belakangan', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    for (const name of ['001-traffic', '004-graphs']) {
      const schema = await readFile(new URL('../../database/' + name + '.sql', import.meta.url), 'utf8')
      await db.query(schema.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'))
    }
    await db.query("INSERT INTO repositories VALUES(1,1,'demo/sample',null,'private',now(),false)")
    expect(await readGraph(db, 'sample')).toBeUndefined()
    expect(await readGraph(db, 'other')).toBeNull()
    await db.query(`INSERT INTO graph_snapshots VALUES
      (1,$1,now(),'0.9.136',$2,now()-interval '1 hour'),
      (1,$3,now()-interval '1 day','0.9.136',$4,now())`, [sha, archive(2), 'b'.repeat(40), Buffer.from('!')])
    expect(await readGraph(db, 'SAMPLE')).toMatchObject({ repo: 'demo/sample', sha })
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
}, 30000)
