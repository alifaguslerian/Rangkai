import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { expect, test, vi } from 'vitest'
import { collect } from '../../src/server/collector/collect.ts'
import { publicRepoIds } from '../../src/server/database/public.ts'
import { readCollectionState } from '../../src/server/collector/schedule.ts'

// Jalankan eksplisit dengan RAKITIN_TEST_URL. Tabel sementara hanya hidup
// di transaksi ini. search_path menutup akses ke tabel aplikasi.
test.skipIf(!process.env.RAKITIN_TEST_URL)('aturan simpan dan visibilitas PostgreSQL', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    // Ikuti urutan instalasi README, tetap di dalam transaksi uji.
    for (const file of ['001-traffic', '002-owner', '003-colors', '004-graphs', '005-positions']) {
      const schema = await readFile(new URL('../../database/' + file + '.sql', import.meta.url), 'utf8')
      await db.query(schema.replace(/^(BEGIN|COMMIT);\r?$/gm, '')
        .replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'))
    }
    // Collector mengelola transaksi per metrik. Gunakan savepoint di dalam tes.
    const commands = new Map([['BEGIN', 'SAVEPOINT step'], ['COMMIT', 'RELEASE SAVEPOINT step'],
      ['ROLLBACK', 'ROLLBACK TO SAVEPOINT step']])
    const isolated = { query: (sql: string, params?: unknown[]) =>
      db.query(commands.get(sql) ?? sql, params) } as unknown as pg.Client
    const repo = (id: number) => ({ id, owner: { id: 10 }, full_name: 'sample/r' + id,
      visibility: 'public', private: false, fork: false, archived: false })
    let repos = [repo(1)]
    let count = 5
    const day = new Date().toISOString().slice(0, 10)
    let account = 10
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/user')) return Response.json({ id: account })
      if (url.includes('/user/repos?')) return Response.json(repos)
      if (url.includes('/r2/')) return new Response(null, { status: 403 })
      const kind = url.includes('/views?') ? 'views' : 'clones'
      const totals = { count, uniques: count - 1 }
      return Response.json({ ...totals, [kind]: [{ ...totals, timestamp: day + 'T00:00:00Z' }] })
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const run = () => collect(isolated, 'test')
    const totals = async () => (await db.query(`SELECT count(*)::int n, sum(total)::int total,
      sum(uniques)::int uniques FROM traffic_daily WHERE github_repo_id=1`)).rows[0]
    expect(await run()).toEqual({ repos: 1, failed: 0 })
    expect(await readCollectionState(db)).toMatchObject({ retry: false, warn: false })
    expect(await totals()).toEqual({ n: 28, total: 10, uniques: 8 })
    account = 20
    await expect(run()).rejects.toThrow('Database terhubung ke pemilik lain')
    expect(await publicRepoIds(db)).toEqual(['1'])
    account = 10
    count = 2
    repos.push(repo(2), repo(3))
    expect(await run()).toEqual({ repos: 3, failed: 2 })
    expect(await readCollectionState(db)).toMatchObject({ last: null, retry: true })
    expect(await totals()).toEqual({ n: 28, total: 10, uniques: 8 })
    expect((await db.query('SELECT DISTINCT github_repo_id FROM traffic_daily ORDER BY 1')).rows)
      .toEqual([{ github_repo_id: '1' }, { github_repo_id: '3' }])
    expect((await db.query('SELECT * FROM collection_runs WHERE NOT success')).rowCount).toBe(2)
    // Dua snapshot dari penarikan pertama, empat dari penarikan kedua.
    expect((await db.query('SELECT * FROM traffic_snapshots')).rowCount).toBe(6)
    expect(await publicRepoIds(db)).toEqual(['1', '2', '3'])
    count = 7
    repos = [repo(1), repo(3)]
    await run()
    expect(await totals()).toEqual({ n: 28, total: 14, uniques: 12 })
    expect(await publicRepoIds(db)).toEqual(['1', '3'])
    expect((await readCollectionState(db)).retry).toBe(false)
    await db.query("UPDATE collection_runs SET fetched_at=now()-interval '4 days' WHERE github_repo_id=3 AND kind='views'")
    expect(await readCollectionState(db)).toMatchObject({ retry: true, warn: true })
    await db.query("UPDATE repositories SET visibility='private' WHERE github_repo_id=1")
    await db.query("UPDATE repositories SET verified_at=statement_timestamp()-interval '49 hours' WHERE github_repo_id=3")
    expect(await publicRepoIds(db)).toEqual([])
    await db.query("UPDATE repositories SET verified_at=NULL WHERE github_repo_id=3")
    expect(await publicRepoIds(db)).toEqual([])
    await db.query("UPDATE repositories SET verified_at=statement_timestamp()-interval '47 hours' WHERE github_repo_id=3")
    expect(await publicRepoIds(db)).toEqual(['3'])
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    await db.query('ROLLBACK')
    await db.end()
  }
}, 60000)
