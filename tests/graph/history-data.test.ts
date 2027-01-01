import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import pg from 'pg'
import { beforeEach, expect, test, vi } from 'vitest'
import { GET, POST } from '../../src/app/api/graph/[name]/history/route.ts'
import { place, readHistory } from '../../src/features/graph/history-data.ts'
import { layout } from '../../src/features/graph/positions.ts'
import type { GraphData } from '../../src/features/graph/types.ts'

const mocks = vi.hoisted(() => ({ owner: vi.fn(), access: vi.fn() }))
vi.mock('../../src/server/owner.ts', () => ({ isOwner: mocks.owner, withOwnerDb: mocks.access }))
beforeEach(() => {
  vi.resetAllMocks()
  mocks.owner.mockResolvedValue(true)
})
const a = 'a'.repeat(40), b = 'b'.repeat(40), c = 'c'.repeat(40)
function data(sha: string, ids: string[]): GraphData {
  return {
    repo: 'demo/test', sha,
    nodes: ids.map(id => ({ id, label: 'Nama ' + id, community: 1, community_name: 'Modul',
      kind: 'app', source_file: 'app.ts', source_location: '' })),
    links: ids.slice(1).map((id, i) => ({
      source: ids[i], target: id, relation: 'calls', confidence: 'EXTRACTED',
    })),
  }
}

function archive(sha: string, ids: string[]) {
  return gzipSync(JSON.stringify({
    ...data(sha, ids), built_at_commit: sha, graph: { schema_version: 1 },
    documents: { STATUS: 'private-info' }, dependencies: [{ name: 'private-info' }],
  }))
}

const context = { params: Promise.resolve({ name: 'test' }) }
const base = 'https://example.org'
function request(sha?: string, origin?: string) {
  return new Request(base + '/api/graph/test/history' + (sha ? '?sha=' + sha : ''), {
    method: origin ? 'POST' : 'GET', headers: origin ? { origin } : {},
  })
}

test('posisi node terkunci, termasuk yang muncul kembali, tetangga baru ditempatkan dekat', () => {
  const saved = new Map()
  const first = data(a, ['1', '2'])
  const points = place(first, saved)
  expect(points).toEqual(layout(first.nodes, first.links))
  const next = data(b, ['2', '3', '4', '5'])
  next.links.pop()
  const updated = place(next, saved)
  expect(updated[0]).toEqual(points[1])
  expect(new Set(updated.map(p => [p.x, p.y].join(','))).size).toBe(4)
  expect(Math.hypot(updated[1].x - points[1].x, updated[1].y - points[1].y)).toBeLessThan(50)
  expect(place(first, saved)).toEqual(points)
  expect(place(next, saved, true)).toEqual(layout(next.nodes, next.links))
  expect(saved.get('1')).toEqual(points[0])
})

test('riwayat dan penataan ulang khusus pemilik, perubahan perlu origin sama dan SHA', async () => {
  mocks.owner.mockResolvedValue(false)
  for (const response of [await GET(request(), context), await POST(request(a, base), context)]) {
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  }
  mocks.owner.mockResolvedValue(true)
  expect((await POST(request(a, 'https://other.org'), context)).status).toBe(403)
  expect((await POST(request(undefined, base), context)).status).toBe(404)
  expect((await GET(request('bad'), context)).status).toBe(404)
  expect(mocks.access).not.toHaveBeenCalled()
})

test('dua snapshot besar dikirim bertahap tanpa dokumen atau dependensi', async () => {
  const ids = Array.from({ length: 400 }, (_, i) => String(i))
  const query = vi.fn(async (sql: string, args: string[]) => {
    if (sql.includes('FROM repositories')) return { rows: [{ github_repo_id: '1', full_name: 'demo/test' }] }
    if (sql.includes('AS sha')) return { rows: [a, b].map(sha => ({ sha, committed_at: new Date() })) }
    if (sql.includes('SELECT payload_gzip')) return { rows: [{ payload_gzip: archive(args[1], ids) }] }
    return { rows: [] }
  })
  mocks.access.mockImplementation(fn => fn({ query }))
  const response = await GET(request(), context)
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  const reader = response.body!.getReader()
  const chunks = []
  for (;;) {
    const result = await reader.read()
    if (result.done) break
    chunks.push(result.value)
  }
  expect(chunks.length).toBeGreaterThan(1)
  const text = Buffer.concat(chunks).toString()
  expect(text).not.toContain('private-info')
  const history = JSON.parse(text)
  expect(history.previous.data.sha).toBe(a)
  expect(history.data.sha).toBe(b)
  expect(history.points).toEqual(history.previous.points)
  expect(history.timeline.map((item: {sha: string}) => item.sha)).toEqual([a, b])
})

test.skipIf(!process.env.RAKITIN_TEST_URL)('riwayat per repo, posisi tersimpan dan penataan hanya pada commit terbaru', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    for (const name of ['001-traffic', '004-graphs', '005-positions']) {
      const schema = await readFile(new URL('../../database/' + name + '.sql', import.meta.url), 'utf8')
      await db.query(schema.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'))
    }
    const txn = new Map([['BEGIN','SAVEPOINT hist'], ['COMMIT','RELEASE SAVEPOINT hist'],
      ['ROLLBACK','ROLLBACK TO SAVEPOINT hist']])
    const isolated = { query: (sql: string, args?: unknown[]) =>
      db.query(txn.get(sql) ?? sql, args) } as unknown as pg.Client
    await db.query(`INSERT INTO repositories VALUES
      (1,1,'demo/test',null,'private',now(),false), (2,1,'demo/other',null,'public',now(),false)`)
    expect(await readHistory(isolated, 'test')).toBeUndefined()
    expect(await readHistory(isolated, 'absent')).toBeNull()
    await db.query(`INSERT INTO graph_snapshots VALUES
      (1,$1,now()-interval '1 day','0.9.136',$2,now()),
      (1,$3,now(),'0.9.136',$4,now()-interval '1 hour'),
      (2,$5,now(),'0.9.136',$6,now())`,
    [a, archive(a, ['old','same']), b, archive(b,['same','new']), c, archive(c,['same'])])
    mocks.access.mockImplementation(fn => fn(isolated))
    expect((await GET(request(c), context)).status).toBe(404)
    const old = await (await GET(request(a), context)).json()
    expect(old.previous).toBeUndefined()
    const current = await (await GET(request(), context)).json()
    expect(current.previous.points).toEqual(old.points)
    expect(current.points[0]).toEqual(old.points[1])
    expect(current.points).toEqual(layout(current.data.nodes, current.data.links))
    expect((await POST(request(a, base), context)).status).toBe(409)
    await db.query("UPDATE graph_positions SET x=1 WHERE node_id='same'")
    expect((await (await GET(request(), context)).json()).points[0].x).toBe(1)
    const tidy = await (await POST(request(b, base), context)).json()
    expect(tidy.points).toEqual(current.points)
    expect(tidy.previous.points[0]).toEqual(old.points[0])
    expect((await db.query('SELECT node_id FROM graph_positions')).rows.length).toBe(3)
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
}, 30_000)
