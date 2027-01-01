import type { Client } from 'pg'
import { decodeSnapshot, graphProjection } from './data.ts'
import { layout } from './positions.ts'
import type { Point } from './scene.ts'
import type { GraphData } from './types.ts'

type Frame = { data: GraphData, points: Point[] }
export type GraphHistory = Frame & {
  timeline: { sha: string, date: string }[]
  previous?: Frame
}

type Positions = Map<string, Point>

// Cari tempat kosong di sekitar tetangga. Seluruh koordinat lama, termasuk
// milik node yang sudah hilang, ikut menempati ruang di kisi ini.
function vacancies(saved: Positions, count: number) {
  const cell = Math.min(12, Math.sqrt(1360 * 640 / ((saved.size + count) * 4)))
  const slots = new Set<number>()
  const columns = Math.ceil(1360 / cell) + 1
  const key = (x: number, y: number) => Math.floor(x / cell) + columns * Math.floor(y / cell)
  for (const { x, y } of saved.values()) slots.add(key(x, y))
  let angle = 0, cursor = 0
  return (near?: Point) => {
    for (let attempt = 0; attempt < 256; attempt++) {
      angle += 2.399963
      const radius = cell * (1.7 + Math.sqrt(attempt))
      const x = near ? near.x + radius * Math.cos(angle) : 28 + (angle * 241 % 1304)
      const y = near ? near.y + radius * Math.sin(angle) : 18 + (angle * 127 % 604)
      if (x < 20 || x > 1340 || y < 16 || y > 624 || slots.has(key(x, y))) continue
      slots.add(key(x, y))
      return { x, y }
    }
    while (cursor < columns * Math.floor(640 / cell)) {
      const slot = cursor++
      const x = (slot % columns + .5) * cell, y = (Math.floor(slot / columns) + .5) * cell
      if (x < 20 || x > 1340 || y < 16 || y > 624 || slots.has(slot)) continue
      slots.add(slot)
      return { x, y }
    }
    throw new Error('Ruang graph penuh.')
  }
}

// Langkah pertama menggunakan tata letak halaman Graph yang sudah ada.
// Setelahnya, perluas dari tetangga yang posisinya diketahui ke node baru.
export function place(data: GraphData, saved: Positions, tidy = false): Point[] {
  const { nodes, links } = data
  if (!saved.size || tidy) {
    const points = layout(nodes, links)
    nodes.forEach(({ id }, i) => saved.set(id, points[i]))
    return points
  }
  const missing = nodes.filter(n => !saved.has(n.id))
  if (missing.length) {
    const free = vacancies(saved, missing.length)
    const neighbors = new Map(nodes.map(n => [n.id, [] as string[]]))
    for (const { source, target } of links) {
      neighbors.get(source)?.push(target)
      neighbors.get(target)?.push(source)
    }
    const queue = nodes.filter(n => saved.has(n.id)).map(n => n.id)
    let cursor = 0
    function expand() {
      while (cursor < queue.length) {
        const id = queue[cursor++]
        for (const next of neighbors.get(id) ?? []) {
          if (saved.has(next) || !neighbors.has(next)) continue
          saved.set(next, free(saved.get(id)))
          queue.push(next)
        }
      }
    }
    expand()
    for (const node of missing) {
      if (saved.has(node.id)) continue
      saved.set(node.id, free())
      queue.push(node.id)
      expand()
    }
  }
  return nodes.map(n => saved.get(n.id)!)
}

type Repo = { github_repo_id: string, full_name: string }

async function frame(db: Client, repo: Repo, sha: string, saved: Positions, tidy = false): Promise<Frame> {
  const result = await db.query<{ payload_gzip: Buffer }>(
    'SELECT payload_gzip FROM graph_snapshots WHERE github_repo_id=$1 AND commit_sha=$2',
    [repo.github_repo_id, sha])
  const data = graphProjection(await decodeSnapshot(repo.full_name, sha, result.rows[0].payload_gzip))
  return { data, points: place(data, saved, tidy) }
}

async function lockedHistory(db: Client, repo: Repo, sha?: string, tidy = false) {
  const id = repo.github_repo_id
  // READ COMMITTED melihat posisi yang disimpan pembaca sebelumnya setelah lock lepas.
  await db.query('SELECT pg_advisory_xact_lock(-$1::bigint)', [id])
  const { rows } = await db.query<{ sha: string, committed_at: Date }>(`
    SELECT commit_sha AS sha, committed_at FROM graph_snapshots WHERE github_repo_id=$1
    ORDER BY committed_at, received_at, commit_sha`, [id])
  const latest = rows.at(-1)
  if (!latest) return undefined
  if (tidy && sha !== latest.sha) return 'stale' as const
  const index = sha ? rows.findIndex(row => row.sha === sha) : rows.length - 1
  if (index < 0) return null

  const positions = await db.query<Point & { node_id: string }>(
    'SELECT node_id, x, y FROM graph_positions WHERE github_repo_id=$1', [id])
  const saved: Positions = new Map(positions.rows.map(({ node_id, x, y }) => [node_id, { x, y }]))
  const existing = new Map(saved)
  if (!saved.size && index !== rows.length - 1) await frame(db, repo, latest.sha, saved)
  const current = await frame(db, repo, rows[index].sha, saved, tidy)
  const previous = index ? await frame(db, repo, rows[index - 1].sha, saved) : undefined
  const changes = [...saved].filter(([key, point]) => existing.get(key) !== point)
  if (changes.length) {
    await db.query(`
      INSERT INTO graph_positions(github_repo_id, node_id, x, y)
      SELECT $1, node_id, x, y FROM unnest($2::text[], $3::float8[], $4::float8[]) AS p(node_id, x, y)
      ON CONFLICT (github_repo_id, node_id) DO UPDATE SET x=excluded.x, y=excluded.y`,
    [id, changes.map(([key]) => key), changes.map(([, p]) => p.x), changes.map(([, p]) => p.y)])
  }
  const timeline = rows.map(row => ({ sha: row.sha, date: row.committed_at.toISOString() }))
  return { timeline, ...current, previous }
}

export async function readHistory(db: Client, name: string, sha?: string, tidy = false):
  Promise<GraphHistory | null | undefined | 'stale'> {
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(name) || name === '.' || name === '..') return null
  const { rows } = await db.query<Repo>(`
    SELECT github_repo_id, full_name FROM repositories
    WHERE lower(split_part(full_name,'/',2))=lower($1)
    ORDER BY archived, verified_at DESC NULLS LAST LIMIT 1`, [name])
  if (!rows.length) return null
  await db.query('BEGIN')
  try {
    const result = await lockedHistory(db, rows[0], sha, tidy)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}
