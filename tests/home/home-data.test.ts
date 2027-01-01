import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { expect, test } from 'vitest'
import { colorSlots, readHome, summarize } from '../../src/features/home/data.ts'
import { readProject } from '../../src/features/project/data.ts'

const now = Date.parse('2026-12-28T12:00Z')
const day = (age: number) => new Date(now - age * 86400000).toISOString().slice(0, 10)
const row = (daily: Record<string, number>) => ({
  id: '1', full_name: 'test/sample', visibility: 'public', daily, views: '0', clones: '0', last: null,
})

test('warna mengikuti ID ketika peringkat berubah dan slot kosong dipakai kembali', () => {
  const previous = colorSlots(['1', '2', '3', '4', '5', '6'], [])
  expect(colorSlots(['2', '6', '1', '5', '3', '4'], previous)).toEqual(['1', '2', '3', '6', '5'])
})

test('nol tetap ada, hari tanpa data kosong, project keenam dan seterusnya digabung', () => {
  const rows = Array.from({ length: 7 }, (_, index) => row({ [day(1)]: index + 1, [day(3)]: 0 }))
  const summary = summarize(rows, now)
  expect(summary.days).toEqual([
    { date: day(3), values: [0, 0, 0, 0, 0, 0] },
    { date: day(1), values: [1, 2, 3, 4, 5, 13] },
  ])
  expect(summary.active).toBe(7)
  expect(summary.ratio).toBeNull()
})

test('kompas pakai hari pembanding yang tersedia dan abaikan hari ini', () => {
  const daily: Record<string, number> = { [day(0)]: 999 }
  for (let age = 1; age <= 21; age++) daily[day(age)] = age <= 7 ? 4 : 2
  expect(summarize([row(daily)], now).ratio).toBe(2)
  delete daily[day(15)]
  expect(summarize([row(daily)], now).ratio).toBeNull()
})

test('kompas dengan pembanding nol tidak menghasilkan Infinity', () => {
  const daily: Record<string, number> = {}
  for (let age = 1; age <= 35; age++) daily[day(age)] = 0
  expect(summarize([row(daily)], now)).toMatchObject({ ratio: null, extreme: 'low' })
  daily[day(1)] = 1
  expect(summarize([row(daily)], now)).toMatchObject({ ratio: null, extreme: 'high' })
})

test.skipIf(!process.env.RAKITIN_TEST_URL)('Home membatasi total, waktu, dan warna sebelum respons pengunjung', async () => {
  const db = new pg.Client({ connectionString: process.env.RAKITIN_TEST_URL })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SET LOCAL search_path TO pg_temp')
    const schema = async (name: string) => {
      const text = await readFile(new URL('../../database/' + name + '.sql', import.meta.url), 'utf8')
      await db.query(text.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'))
    }
    await schema('001-traffic')
    await db.query(`INSERT INTO repositories (github_repo_id,owner_id,full_name,visibility,verified_at,archived)
      VALUES (1,1,'test/visible','public',now(),false), (2,1,'test/private','private',now(),false),
      (3,1,'test/stale','public',now()-interval '49 hours',false);
      INSERT INTO traffic_daily VALUES (1,current_date,'views',3,2), (2,current_date,'views',9,8),
      (3,current_date,'views',6,4);
      INSERT INTO collection_runs (github_repo_id,kind,fetched_at,first_day,last_day,success)
      VALUES (2,'views',now(),current_date,current_date,true)`)
    const transactions = new Map([['BEGIN', 'SAVEPOINT home'], ['COMMIT', 'RELEASE SAVEPOINT home'],
      ['ROLLBACK', 'ROLLBACK TO SAVEPOINT home']])
    const isolated = { query: (sql: string, args?: unknown[]) =>
      db.query(transactions.get(sql) ?? sql, args) } as unknown as pg.Client
    expect((await readHome(isolated, false)).rows).toHaveLength(1)
    await schema('003-colors')
    expect(await readProject(db, 'private', false)).toBeNull()
    expect(await readProject(db, 'stale', false)).toBeNull()
    expect(await readProject(db, 'private', true)).toMatchObject({ views: [{ values: [9] }] })
    expect(await readProject(db, 'VISIBLE', false)).toMatchObject({ views: [{ values: [3] }], clones: [] })
    const owner = await readHome(isolated, true)
    const visitor = await readHome(isolated, false)
    expect(owner.slots).toEqual(['2', '3', '1', null, null])
    expect(visitor.slots).toEqual(['1', null, null, null, null])
    expect(visitor.rows).toMatchObject([{ full_name: 'test/visible', views: '3', last: null }])
    expect(summarize(visitor.rows).days[0].values).toEqual([3, 0, 0, 0, 0, 0])
    await db.query("UPDATE repositories SET visibility='public' WHERE github_repo_id=2")
    expect((await readHome(isolated, false)).slots).toEqual(['1', '2', null, null, null])
  } finally {
    await db.query('ROLLBACK')
    await db.end()
  }
}, 30000)
