import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual, promisify } from 'node:util'
import { gzip, gunzip } from 'node:zlib'
import type { Client } from 'pg'

const columns = {
  repositories: ['github_repo_id', 'owner_id', 'full_name', 'description', 'visibility', 'verified_at', 'archived'],
  traffic_daily: ['github_repo_id', 'day', 'kind', 'total', 'uniques'],
  traffic_snapshots: ['github_repo_id', 'fetched_at', 'kind', 'total', 'uniques'],
  collection_runs: ['id', 'github_repo_id', 'kind', 'fetched_at', 'first_day', 'last_day', 'success', 'error_message'],
}
const tables = Object.keys(columns) as (keyof typeof columns)[]
const maxJsonBytes = 256 * 1024 * 1024
type Row = Record<string, string | null>
type Data = Record<keyof typeof columns, Row[]>
type Archive = { format: 'rakitin-statistics', version: 1, createdAt: string, data: Data }
const nullable = new Set(['description', 'verified_at', 'error_message'])

export class BackupError extends Error {}

function check(ok: unknown): asserts ok {
  if (!ok) throw new BackupError('Format atau isi backup tidak valid.')
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function validate(input: unknown): asserts input is Archive {
  check(object(input) && input.format === 'rakitin-statistics' && input.version === 1)
  check(typeof input.createdAt === 'string' && Number.isFinite(Date.parse(input.createdAt)))
  check(object(input.data) && Object.keys(input.data).length === tables.length)
  for (const table of tables) {
    const rows = input.data[table]
    check(Array.isArray(rows))
    for (const row of rows) {
      check(object(row) && Object.keys(row).length === columns[table].length)
      for (const field of columns[table]) {
        check(typeof row[field] === 'string' || (row[field] === null && nullable.has(field)))
      }
    }
  }
}

export async function decode(bytes: Buffer) {
  const json = await promisify(gunzip)(bytes, { maxOutputLength: maxJsonBytes })
  const archive: unknown = JSON.parse(json.toString('utf8'))
  validate(archive)
  return archive
}

// PostgreSQL merender bigint dan timestamp sebagai teks agar presisi tetap utuh.
async function readTables(db: Client) {
  await db.query("SET LOCAL TIME ZONE 'UTC'")
  await db.query("SET LOCAL DateStyle TO 'ISO, YMD'")
  const data = {} as Data
  for (const table of tables) {
    const fields = columns[table].map(name => name + '::text AS ' + name).join(', ')
    const order = table === 'repositories' ? 'repositories.github_repo_id'
      : table === 'collection_runs' ? 'collection_runs.id'
      : table === 'traffic_daily' ? 'traffic_daily.github_repo_id, traffic_daily.day, traffic_daily.kind COLLATE "C"'
      : 'traffic_snapshots.github_repo_id, traffic_snapshots.fetched_at, traffic_snapshots.kind COLLATE "C"'
    data[table] = (await db.query<Row>(`SELECT ${fields} FROM public.${table} ORDER BY ${order}`)).rows
  }
  return data
}

export async function exportStats(db: Client) {
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  try {
    const archive: Archive = { format: 'rakitin-statistics', version: 1,
      createdAt: new Date().toISOString(), data: await readTables(db) }
    validate(archive)
    await db.query('COMMIT')
    return archive
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}

export async function encode(archive: Archive) {
  validate(archive)
  const json = JSON.stringify(archive)
  if (Buffer.byteLength(json) > maxJsonBytes) throw new BackupError('Backup melebihi batas JSON 256 MiB.')
  return promisify(gzip)(json)
}

export async function restoreStats(db: Client, archive: Archive, verifyOnly = false) {
  validate(archive)
  const schema = await readFile(new URL('../../../database/001-traffic.sql', import.meta.url), 'utf8')
  await db.query('BEGIN')
  try {
    await db.query('SET LOCAL search_path TO public')
    const existing = await db.query(`SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
      WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%'
        AND c.relkind IN ('r','p','f','v','m','S') LIMIT 1`)
    if (existing.rowCount) throw new BackupError('Restore dibatalkan. Database tujuan harus kosong.')
    // CREATE harus gagal kalau ada proses lain yang membuat tabel di saat bersamaan.
    await db.query(schema.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TABLE'))
    for (const table of tables) {
      const fields = columns[table].join(', ')
      const override = table === 'collection_runs' ? 'OVERRIDING SYSTEM VALUE' : ''
      await db.query(`INSERT INTO public.${table} (${fields}) ${override}
        SELECT ${fields} FROM jsonb_populate_recordset(NULL::public.${table}, $1::jsonb)`,
        [JSON.stringify(archive.data[table])])
    }
    await db.query(`SELECT setval(pg_get_serial_sequence('public.collection_runs','id'),
      COALESCE(MAX(id),1), MAX(id) IS NOT NULL) FROM public.collection_runs`)
    if (!isDeepStrictEqual(await readTables(db), archive.data))
      throw new BackupError('Hasil restore berbeda dari backup.')
    await db.query(verifyOnly ? 'ROLLBACK' : 'COMMIT')
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}
