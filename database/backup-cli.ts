import { mkdir, readFile, realpath, link, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { BackupError, decode, encode, exportStats, restoreStats } from './backup.ts'

function connection(key: 'DATABASE_URL' | 'RESTORE_DATABASE_URL') {
  const value = process.env[key]
  if (!value) throw new BackupError('Isi ' + key + ' di .env lokal.')
  const url = new URL(value)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length <= 1)
    throw new BackupError('Periksa URL PostgreSQL.')
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.searchParams.set('sslmode', 'verify-full')
  return url
}

async function save(db: pg.Client) {
  const dir = join(homedir(), 'Documents', 'Rakitin', 'backups')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const root = await realpath(fileURLToPath(new URL('../', import.meta.url)))
  const path = relative(root, await realpath(dir))
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw new BackupError('Folder backup harus di luar repo.')
  const archive = await exportStats(db)
  const bytes = await encode(archive)
  const file = join(dir, 'rakitin-' + archive.createdAt.replace(/[:.]/g, '-') + '.json.gz')
  const temporary = join(dir, randomUUID() + '.partial')
  await writeFile(temporary, bytes, { flag: 'wx', mode: 0o600, flush: true })
  try {
    const written = await readFile(temporary)
    if (!bytes.equals(written)) throw new BackupError('Isi file backup berbeda.')
    await decode(written)
    // Publikasikan file lengkap tanpa menimpa backup lain.
    await link(temporary, file)
  } finally {
    await unlink(temporary)
  }
  console.log('Backup terverifikasi:', file)
}

async function main() {
  const [command, file, option, ...extra] = process.argv.slice(2)
  const restore = command === 'restore'
  if (!restore && (command !== 'backup' || file)) throw new BackupError('Jalankan npm run backup.')
  if (restore && (!file || (option && option !== '--verify-only') || extra.length))
    throw new BackupError('Gunakan npm run restore -- "<file.json.gz>" [--verify-only]')
  const archive = restore ? await decode(await readFile(file)) : undefined
  const url = connection(restore ? 'RESTORE_DATABASE_URL' : 'DATABASE_URL')
  if (restore && process.env.DATABASE_URL) {
    const source = connection('DATABASE_URL')
    const identity = (u: URL) => u.hostname.replace('-pooler.', '.') + ':' +
      (u.port || '5432') + decodeURIComponent(u.pathname)
    if (identity(source) === identity(url)) throw new BackupError('Tujuan sama dengan database utama.')
  }
  const db = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 15000 })
  db.on('error', () => { process.exitCode = 1 })
  try {
    await db.connect()
    if (archive) {
      await restoreStats(db, archive, option === '--verify-only')
      console.log(option ? 'Seluruh baris cocok. Transaksi uji dibatalkan.' : 'Restore selesai dan terverifikasi.')
    } else {
      await save(db)
    }
  } finally {
    await db.end()
  }
}

main().catch(error => {
  console.error(error instanceof BackupError ? error.message :
    'Operasi gagal. Periksa file gzip, izin folder, dan koneksi PostgreSQL.')
  process.exitCode = 1
})
