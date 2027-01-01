import { createHash, createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import pg from 'pg'
import { expect, test, vi } from 'vitest'
import { authorize } from '../../src/server/sync-auth.ts'
import { parsePart, receive } from '../../src/server/database/graph.ts'

test('kunci Actions dibatasi untuk graph satu repo, termasuk saat kapitalisasi berubah', () => {
  const key = 'k'.repeat(32)
  const token = createHmac('sha256', key).update('rakitin:graph:v1:sample/one').digest('hex')
  const req = (repo: string) => new Request('https://example.org', {
    headers: { authorization: 'Bearer ' + token, 'x-repository': repo },
  })
  try {
    vi.stubEnv('GRAPH_SYNC_KEY', key)
    vi.stubEnv('BACKUP_SYNC_KEY', 'b'.repeat(32))
    expect(authorize(req('Sample/One'), 'graph')).toBe(0)
    expect(authorize(req('sample/two'), 'graph')).toBe(401)
    expect(authorize(req('sample/one'), 'backup')).toBe(401)
  } finally { vi.unstubAllEnvs() }
})

test('akses graph dan backup terpisah dan tidak bisa memakai kunci cron', () => {
  const request = new Request('http://localhost', {headers:{ authorization:'Bearer ' + 'a'.repeat(32) }})
  try {
    vi.stubEnv('GRAPH_SYNC_KEY', 'a'.repeat(32))
    vi.stubEnv('BACKUP_SYNC_KEY', 'b'.repeat(32))
    expect(authorize(request, 'graph')).toBe(0)
    expect(authorize(request, 'backup')).toBe(401)
    vi.stubEnv('CRON_SECRET', 'a'.repeat(32))
    expect(authorize(request, 'graph')).toBe(503)
    expect(parsePart(new Headers())).toBeNull()
  } finally { vi.unstubAllEnvs() }
})

test('metadata dampak menerima versi lama dan menolak override di luar snapshot', async () => {
  async function submit(graphFields: object, overrides?: unknown) {
    const sha = 'a'.repeat(40), repo = 'test/sample'
    const bytes = gzipSync(JSON.stringify({
      repo, built_at_commit:sha, committed_at:'2026-01-01T12:00:00Z',
      graph:{schema_version:1,graphify_version:'0.9.136',...graphFields},
      nodes:[{id:'base',label:'run',kind:'app'}, {id:'impl',label:'run',kind:'app',overrides}],
      links:[{source:'impl',target:'base',relation:'calls',source_location:'L4,L11'}],
      documents:{}, dependencies:[],
    }))
    const client = {query:async (sql:string) => {
      if (sql.startsWith('SELECT github_repo_id')) return {rowCount:1,rows:[{github_repo_id:'1'}]}
      if (sql.startsWith('SELECT part_index')) return {rows:[{part_index:0,content:bytes}]}
      return {rowCount:0}
    }} as unknown as pg.Client
    const digest = createHash('sha256').update(bytes).digest('hex')
    return receive(client,{sha,repo,index:0,count:1,digest},bytes)
  }
  expect(await submit({})).toBe(204)
  expect(await submit({impact_version:1},['base'])).toBe(204)
  expect(await submit({impact_version:2})).toBe(422)
  expect(await submit({},['base'])).toBe(422)
  for (const invalid of [null,'base',[],['missing'],['impl'],['base','base'],[{}]])
    expect(await submit({impact_version:1},invalid)).toBe(422)
})

test.skipIf(!process.env.RAKITIN_TEST_URL)('snapshot atomik, tahan retry dan menolak schema asing', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    for (const name of ['001-traffic','004-graphs']) {
      const schema = await readFile(new URL('../../database/' + name + '.sql', import.meta.url),'utf8')
      await db.query(schema.replaceAll('CREATE TABLE IF NOT EXISTS','CREATE TEMP TABLE'))
    }
    await db.query("INSERT INTO repositories VALUES(1,1,'test/sample',null,'public',now(),false)")
    const tx: Record<string,string> = { BEGIN:'SAVEPOINT part', COMMIT:'RELEASE SAVEPOINT part', ROLLBACK:'ROLLBACK TO SAVEPOINT part' }
    const client = { query:(sql:string,args?:unknown[]) => db.query(tx[sql] ?? sql,args) } as pg.Client
    const sha = 'a'.repeat(40), repo = 'test/sample'
    const data = { repo, built_at_commit:sha, committed_at:'2026-01-01T12:00:00Z',
      graph:{schema_version:1,graphify_version:'0.9.136'}, nodes:[], links:[], documents:{}, dependencies:[] }
    const bytes = gzipSync(JSON.stringify(data))
    const digest = (b:Buffer) => createHash('sha256').update(b).digest('hex')
    const p = { repo,sha,index:0,count:2,digest:digest(bytes) }
    expect(await receive(client,{...p,repo:'test/missing'},bytes)).toBe(404)
    for (const bad of [{...data,graph:{...data.graph,schema_version:2}},{...data,code:'forbidden'}]) {
      const invalid = gzipSync(JSON.stringify(bad))
      expect(await receive(client,{...p,count:1,digest:digest(invalid)},invalid)).toBe(422)
    }
    expect(await receive(client,{...p,count:1},bytes.subarray(0,10))).toBe(422)
    expect(await receive(client,{...p,index:1},bytes.subarray(10))).toBe(202)
    expect((await db.query('SELECT 1 FROM graph_snapshots')).rowCount).toBe(0)
    expect(await receive(client,p,bytes.subarray(0,10))).toBe(204)
    expect(await receive(client,p,bytes.subarray(0,10))).toBe(204)
    expect((await db.query('SELECT 1 FROM graph_snapshots')).rowCount).toBe(1)
    expect((await db.query('SELECT 1 FROM graph_parts')).rowCount).toBe(0)
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
},60000)
