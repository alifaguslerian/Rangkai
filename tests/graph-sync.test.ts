import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import pg from 'pg'
import { expect, test, vi } from 'vitest'
import { authorize } from '../app/api/sync/auth.ts'
import { parsePart, receive } from '../database/graph.ts'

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

test.skipIf(!process.env.RAKITIN_TEST_URL)('snapshot atomik, tahan retry dan menolak schema asing', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    for (const name of ['001-traffic','004-graphs']) {
      const schema = await readFile(new URL('../database/' + name + '.sql', import.meta.url),'utf8')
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
