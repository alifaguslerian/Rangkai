import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import type { Client } from 'pg'
import type { GraphData, GraphLink, GraphNode } from './types.ts'

const decompress = promisify(gunzip)
type Row = { full_name: string, commit_sha: string | null, payload_gzip: Buffer | null }

export type Snapshot = {
  repo: string
  sha: string
  nodes: GraphNode[]
  links: GraphLink[]
  documents: Partial<Record<'README' | 'STATUS' | 'DECISIONS', string>>
  dependencies: { name: string, file: string, version: string }[]
  graph: { impact_version?: number }
}

// Khusus server. null = repo tidak ditemukan, undefined = belum terhubung.
export async function readSnapshot(db: Client, name: string): Promise<Snapshot | null | undefined> {
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(name) || name === '.' || name === '..') return null
  const { rows } = await db.query<Row>(`
    SELECT r.full_name, g.commit_sha, g.payload_gzip
    FROM (
      SELECT github_repo_id, full_name FROM repositories
      WHERE lower(split_part(full_name,'/',2))=lower($1)
      ORDER BY archived, verified_at DESC NULLS LAST LIMIT 1
    ) r
    LEFT JOIN LATERAL (
      SELECT commit_sha, payload_gzip FROM graph_snapshots
      WHERE github_repo_id=r.github_repo_id
      ORDER BY committed_at DESC, received_at DESC, commit_sha DESC LIMIT 1
    ) g ON true`, [name])
  const row = rows[0]
  if (!row) return null
  if (!row.commit_sha || !row.payload_gzip) return undefined
  return decodeSnapshot(row.full_name, row.commit_sha, row.payload_gzip)
}

export async function decodeSnapshot(repo: string, sha: string, payload: Buffer): Promise<Snapshot> {
  // Isi snapshot sudah divalidasi saat diunggah.
  const bytes = await decompress(payload, { maxOutputLength: 64 * 1024 * 1024 })
  const data = JSON.parse(bytes.toString('utf8'))
  if (data.graph?.schema_version !== 1 || data.built_at_commit !== sha)
    throw new Error('Snapshot graph tidak sesuai.')
  return { ...data, repo, sha }
}

export async function readGraph(db: Client, name: string): Promise<GraphData | null | undefined> {
  const data = await readSnapshot(db, name)
  return data && graphProjection(data)
}

export function graphProjection(data: Snapshot): GraphData {
  return {
    repo: data.repo,
    sha: data.sha,
    impactVersion: data.graph.impact_version === 1 ? 1 : 0,
    nodes: data.nodes.map((n: GraphNode) => ({
      id: n.id, label: n.label, community: n.community ?? -1, community_name: n.community_name ?? '',
      source_file: n.source_file ?? '', source_location: n.source_location ?? '', kind: n.kind,
      overrides: n.overrides,
    })),
    links: data.links.map((l: GraphLink) => ({
      source: l.source, target: l.target, relation: l.relation, confidence: l.confidence ?? '',
      source_file: l.source_location ? l.source_file : undefined,
      source_location: l.source_location || undefined,
    })),
  }
}
