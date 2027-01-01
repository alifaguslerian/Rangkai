import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import pg from 'pg'
import { expect, test } from 'vitest'
import { readHomeGraph } from '../../src/features/home/graph.ts'
import { colors } from '../../src/features/home/data.ts'
import { layoutHomeGraph } from '../../src/features/home/layout.ts'

const brown = colors[5]
const ranked = Array.from({ length: 6 }, (_, i) => ({
  id: String(i+1), fullName: 'demo/p' + (i+1), color: colors[i],
}))
const sha = 'a'.repeat(40)

test('posisi tetap sama saat dihitung ulang dan node dengan lebih banyak relasi lebih besar', () => {
  const files = ['a','b','c','d'].map(label => ({ project: 'demo', color: colors[0], label }))
  const first = layoutHomeGraph(files, [[0, 1], [0, 2]], true)
  const second = layoutHomeGraph(files, [[0, 1], [0, 2]], false)
  expect(second.nodes).toEqual(first.nodes.map(({ x, y, r, color }) => ({ x, y, r, color })))
  expect(first.nodes[0].r).toBeGreaterThan(first.nodes[1].r)
  expect(first.nodes[1].r).toBeGreaterThan(first.nodes[3].r)
  expect(layoutHomeGraph(files.slice(0, 1), [], false).nodes[0]).toMatchObject({ x: 400, y: 310 })
})

function snapshot(count = 2, use = true, file = 'package.json') {
  const nodes = Array.from({ length: count }, (_, i) => ({
    id: 'raw-' + i, label: 'fn' + i, kind: 'app', source_file: 'src/' + i + '.ts',
  }))
  nodes.push(
    { id: 'symbol', label: 'helper', kind: 'app', source_file: 'src/0.ts' },
    { id: 'test', label: 'test', kind: 'test', source_file: 'test.ts' },
    { id: 'ref_react', label: 'react', kind: 'config', source_file: 'package.json' },
  )
  const links = [
    { source: 'symbol', target: 'raw-0', relation: 'calls' },
    { source: 'symbol', target: 'test', relation: 'calls' },
    { source: 'raw-1', target: 'symbol', relation: 'calls' },
    ...Array.from({ length: count - 1 }, (_, i) =>
      ({ source: 'raw-0', target: 'raw-' + (i+1), relation: 'imports' })),
  ]
  if (use) links.push({ source: 'raw-0', target: 'ref_react', relation: 'imports_from' })
  return gzipSync(JSON.stringify({
    nodes, links, graph: { schema_version: 1 }, dependencies: [{ name: 'react', file }],
    built_at_commit: sha, documents: { STATUS: 'hidden' },
  }))
}

function fixture(payloads: Record<string, Buffer>) {
  const reads: string[] = []
  const db = { query: async (sql: string, [id]: [string | string[]]) => {
    if (Array.isArray(id))
      return { rows: id.filter(i => payloads[i]).map(i => ({ id: i, commit_sha: sha })) }
    reads.push(id)
    return { rows: [{ payload_gzip: payloads[id] }] }
  } } as unknown as pg.Client
  return { db, reads }
}

test('tanpa snapshot lima besar, pemilik mendapat kelima nama dan peringkat enam tetap dilewati', async () => {
  const { db, reads } = fixture({ '6': snapshot() })
  expect(await readHomeGraph(db, ranked, true, brown)).toEqual({ missingGraphs: ['p1','p2','p3','p4','p5'] })
  expect(await readHomeGraph(db, ranked, false, brown)).toEqual({})
  expect(reads).toEqual([])
})

test('impor nyata menyatukan dua project, nama file sama tetap terpisah dan data publik anonim', async () => {
  const { db, reads } = fixture({ '1': snapshot(), '3': snapshot(), '6': snapshot() })
  const result = await readHomeGraph(db, ranked, true, brown)
  expect(result.missingGraphs).toEqual(['p2','p4','p5'])
  expect(result.graph?.nodes).toHaveLength(5)
  expect(result.graph?.edges).toHaveLength(4)
  expect(result.graph?.nodes[4]).toMatchObject({ color: brown, label: 'react', project: 'p1' })
  expect(await readHomeGraph(db, ranked, true, brown)).toBe(result)
  expect(reads).toEqual(['1','3'])
  const visitor = await readHomeGraph(db, ranked, false, brown)
  expect(visitor.missingGraphs).toBeUndefined()
  expect(visitor.graph?.edges).toEqual(result.graph?.edges)
  for (const node of visitor.graph!.nodes)
    expect(Object.keys(node).sort()).toEqual(['color','r','x','y'])
  expect(reads).toEqual(['1','3','1','3'])
})

test('manifest saja tidak membuat jembatan dan kegagalan satu snapshot tidak disimpan', async () => {
  const data = { '1': snapshot(), '2': Buffer.from('bad') }
  const { db } = fixture(data)
  const top = ranked.slice(0, 2)
  expect((await readHomeGraph(db, top, true, brown)).graph?.nodes).toHaveLength(2)
  data['2'] = snapshot(2, false)
  const { graph } = await readHomeGraph(db, top, true, brown)
  expect(graph?.nodes).toHaveLength(4)
  expect(graph?.edges).toHaveLength(2)
})

test('paket dengan nama sama dari ekosistem berbeda tidak disatukan', async () => {
  const { db } = fixture({ '1': snapshot(), '2': snapshot(2, true, 'requirements.txt') })
  const { graph } = await readHomeGraph(db, ranked.slice(0, 2), false, brown)
  expect(graph?.nodes).toHaveLength(4)
  expect(graph?.edges).toHaveLength(2)
})

test('maksimal 600 node termasuk teknologi, file terhubung diprioritaskan secara proporsional', async () => {
  const { db } = fixture({ '1': snapshot(800), '2': snapshot(400) })
  const { graph } = await readHomeGraph(db, ranked, true, brown)
  expect(graph?.nodes).toHaveLength(600)
  expect(graph?.nodes.filter(n => n.color === brown)).toHaveLength(1)
  expect(graph?.nodes.filter(n => n.color === colors[1])).toHaveLength(200)
  expect(graph?.edges).toHaveLength(599)
  expect(graph?.nodes.slice(0, 2).map(n => n.label)).toEqual(['src/0.ts','src/0.ts'])
})

test.skipIf(!process.env.RAKITIN_TEST_URL)('verifikasi ulang status sebelum cache dan ambil hanya snapshot terbaru', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    for (const name of ['001-traffic', '004-graphs']) {
      const sql = await readFile(new URL('../../database/' + name + '.sql', import.meta.url), 'utf8')
      await db.query(sql.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'))
    }
    await db.query(`INSERT INTO repositories VALUES
      (1,1,'demo/p1',null,'public',now(),false),
      (2,1,'demo/p2',null,'public',now()-interval '49 hours',false),
      (3,1,'demo/p3',null,'private',now(),false)`)
    await db.query(`INSERT INTO graph_snapshots VALUES
      (1,$1,now(),'0.9.136',$2,now()-interval '1 hour'),
      (1,$3,now()-interval '1 day','0.9.136',$4,now()),
      (2,$1,now(),'0.9.136',$2,now()), (3,$1,now(),'0.9.136',$2,now())`,
      [sha, snapshot(), 'b'.repeat(40), Buffer.from('bad')])
    const top = ranked.slice(0, 3)
    expect((await readHomeGraph(db, top, true, brown)).graph?.nodes).toHaveLength(7)
    expect((await readHomeGraph(db, top, false, brown)).graph?.nodes).toHaveLength(2)
    await db.query("UPDATE repositories SET visibility='private' WHERE github_repo_id=1")
    expect(await readHomeGraph(db, top, false, brown)).toEqual({})
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
}, 30000)
