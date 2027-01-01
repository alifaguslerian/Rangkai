import type { Client } from 'pg'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'

export const limit = 3_000_000
type Part = { repo: string, sha: string, digest: string, index: number, count: number }

export function parsePart(headers: Headers): Part | null {
  const repo = headers.get('x-repository') ?? ''
  const sha = headers.get('x-commit') ?? ''
  const digest = headers.get('x-digest') ?? ''
  const index = Number(headers.get('x-index') ?? -1)
  const count = Number(headers.get('x-count'))
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || !/^[0-9a-f]{40}$/.test(sha) ||
    !/^[0-9a-f]{64}$/.test(digest) || !Number.isInteger(index) || !Number.isInteger(count) ||
    index < 0 || index >= count || count > 16) return null
  return { repo, sha, digest, index, count }
}

type Fields = Record<string, unknown>
const object = (v: unknown): v is Fields => !!v && typeof v === 'object' && !Array.isArray(v)
const only = (v: Fields, keys: string[]) => Object.keys(v).every(k => keys.includes(k))
const str = (v: unknown): v is string => typeof v === 'string' && v.length <= 4096 && !v.includes('\0')
const path = (v: unknown) => str(v) && !/(^|[\\/])(\.env[^/]*|\.\.|\.git)([\\/]|$)|^([\\/]|\w:)/i.test(v)

function validate(bytes: Buffer, part: Part) {
  if (createHash('sha256').update(bytes).digest('hex') !== part.digest) return null
  try {
    const data: unknown = JSON.parse(gunzipSync(bytes, { maxOutputLength: 64 * 1024 * 1024 }).toString())
    if (!object(data) || !only(data, ['repo','built_at_commit','committed_at','graph','nodes','links','documents','dependencies']) ||
        data.repo !== part.repo || data.built_at_commit !== part.sha || !str(data.committed_at) ||
        !Number.isFinite(Date.parse(data.committed_at)) || !object(data.graph) ||
        !only(data.graph,['schema_version','graphify_version','impact_version']) || data.graph.schema_version !== 1 ||
        ('impact_version' in data.graph && data.graph.impact_version !== 1) ||
        data.graph.graphify_version !== '0.9.136' || !Array.isArray(data.nodes) || !Array.isArray(data.links) ||
        !object(data.documents) || !only(data.documents,['README','DECISIONS','STATUS']) ||
        !Object.values(data.documents).every(t => typeof t === 'string' && t.length <= 524288) ||
        !Array.isArray(data.dependencies) || !data.dependencies.every(d => object(d) &&
          only(d,['file','name','version']) && path(d.file) && str(d.name) && str(d.version))) return null
    const ids = new Set<string>()
    for (const n of data.nodes) {
      if (!object(n) || !only(n,['id','label','file_type','source_file','source_location','community','community_name','kind','overrides']) ||
          !str(n.id) || !n.id || ids.has(n.id) || !str(n.label) || !path(n.source_file ?? '') ||
          !['app','test','docs','config','external'].includes(String(n.kind)) ||
          !Object.entries(n).every(([k,v]) => k === 'overrides' || v == null || (k === 'community' ? Number.isInteger(v) : str(v)))) return null
      ids.add(n.id)
    }
    for (const { id, overrides } of data.nodes) {
      if (overrides === undefined) continue
      if (data.graph.impact_version !== 1 || !Array.isArray(overrides) || !overrides.length ||
          overrides.length >= ids.size || new Set(overrides).size !== overrides.length ||
          !overrides.every(key => str(key) && key !== id && ids.has(key))) return null
    }
    for (const l of data.links) {
      if (!object(l) || !only(l,['source','target','relation','confidence','source_file','source_location']) ||
          !str(l.source) || !str(l.target) || !ids.has(l.source) || !ids.has(l.target) || !str(l.relation) ||
          !path(l.source_file ?? '') || !Object.entries(l).every(([k,v]) => v == null || str(v) ||
            (k === 'source_location' && typeof v === 'string' && /^L\d+(,L\d+)+$/.test(v)))) return null
    }
    return new Date(data.committed_at)
  } catch { return null }
}

export async function receive(db: Client, p: Part, content: Buffer) {
  if (!content.length || content.length > limit) return 413
  await db.query('BEGIN')
  try {
    const result = await db.query(`SELECT github_repo_id FROM repositories
      WHERE lower(full_name)=lower($1) AND NOT archived AND visibility IN ('public','private') FOR UPDATE`, [p.repo])
    if (result.rowCount !== 1) {
      await db.query('ROLLBACK')
      return 404
    }
    const id = result.rows[0].github_repo_id
    const exists = await db.query('SELECT 1 FROM graph_snapshots WHERE github_repo_id=$1 AND commit_sha=$2', [id,p.sha])
    if (exists.rowCount) {
      await db.query('COMMIT')
      return 204
    }
    await db.query("DELETE FROM graph_parts WHERE received_at < now()-interval '24 hours'")
    const key = [id,p.digest]
    await db.query(`INSERT INTO graph_parts(github_repo_id,digest,part_index,content)
      VALUES($1,$2,$3,$4) ON CONFLICT(github_repo_id,digest,part_index)
      DO UPDATE SET content=EXCLUDED.content,received_at=now()`, [...key,p.index,content])
    const parts = await db.query(`SELECT part_index,content FROM graph_parts WHERE github_repo_id=$1 AND digest=$2
      ORDER BY part_index`, key)
    if (parts.rows.length < p.count) {
      await db.query('COMMIT')
      return 202
    }
    const bytes = Buffer.concat(parts.rows.map(r => r.content))
    const time = parts.rows.length === p.count && parts.rows.every((r,i) => r.part_index === i) && validate(bytes,p)
    await db.query('DELETE FROM graph_parts WHERE github_repo_id=$1 AND digest=$2', key)
    if (time) await db.query(`INSERT INTO graph_snapshots
      (github_repo_id,commit_sha,committed_at,graphify_version,payload_gzip)
      VALUES($1,$2,$3,'0.9.136',$4) ON CONFLICT DO NOTHING`, [id,p.sha,time,bytes])
    await db.query('COMMIT')
    return time ? 204 : 422
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}
