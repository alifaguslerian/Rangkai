import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import type { Client } from 'pg'
import type { GraphLink, GraphNode } from './graph/types.ts'
import type { HomeData } from './home-types.ts'
import { layoutHomeGraph } from './home-layout.ts'

const decompress = promisify(gunzip)
const limit = 600
const imports = new Set(['imports', 'imports_from', 'dynamic_import', 'requires', 're_exports'])
type Project = { id: string, fullName: string, color: string }
type Preview = Pick<HomeData, 'graph' | 'missingGraphs'>
type FileNode = {
  path: string
  neighbors: Set<FileNode>
  technologies: Set<string>
}
type Group = { project: string, color: string, files: FileNode[] }
type Snapshot = {
  graph: { schema_version: number }
  built_at_commit: string
  nodes: GraphNode[]
  links: GraphLink[]
  dependencies: { name: string, file: string }[]
}

// Collapse symbols by source file within one repository. IDs and paths from
// different repositories never identify the same node.
function filesOf(snapshot: Snapshot) {
  const files = new Map<string, FileNode>()
  const byId = new Map<string, FileNode>()
  const technologies = new Map<string, string>()
  const packages = new Map<string, string>()
  for (const { name, file } of snapshot.dependencies) {
    // The same package name in two different registries is not evidence
    // that the projects use the same technology.
    const registry = file === 'requirements.txt' || file === 'pyproject.toml' ? 'python' : file
    packages.set(name, registry + ':' + name)
  }
  for (const node of snapshot.nodes) {
    if (node.kind === 'app' && node.source_file) {
      const path = node.source_file.replaceAll('\\', '/')
      if (!files.has(path)) files.set(path, { path, neighbors: new Set(), technologies: new Set() })
      byId.set(node.id, files.get(path)!)
    } else if (node.kind === 'external' || node.kind === 'config') {
      // Graphify can anchor a package reference in package.json, not just
      // in an external node. A dependency alone is never evidence of usage.
      const key = packages.get(node.label)
      if (key) technologies.set(node.id, key)
    }
  }
  for (const link of snapshot.links) {
    const from = byId.get(link.source)
    if (!from) continue
    const to = byId.get(link.target)
    if (to && to !== from) {
      from.neighbors.add(to)
      to.neighbors.add(from)
    }
    const tech = technologies.get(link.target)
    if (tech && imports.has(link.relation)) from.technologies.add(tech)
  }
  return [...files.values()]
}

// First include each eligible project, then allocate in proportion to file
// count. A shared package only consumes a slot once two displayed files from
// distinct projects import it.
function combine(groups: Group[], owner: boolean, brown: string): Preview {
  const nodes: { project: string, color: string, label: string }[] = []
  const indices = new Map<FileNode, number>()
  const users = new Map<string, number[]>()
  const shared = new Set<string>()
  const buckets = groups.filter(g => g.files.length).map(group => {
    group.files.sort((a, b) => b.neighbors.size - a.neighbors.size || a.path.localeCompare(b.path, 'en'))
    return { ...group, used: 0 }
  })
  while (buckets.length && nodes.length + shared.size < limit) {
    const bucket = buckets.reduce((a, b) => a.used * b.files.length <= b.used * a.files.length ? a : b)
    const { files, project, color } = bucket
    const file = files[bucket.used++]
    if (bucket.used === files.length) buckets.splice(buckets.indexOf(bucket), 1)
    const index = nodes.length
    indices.set(file, index)
    nodes.push({ project, color, label: file.path })
    const reserve = buckets.filter(b => !b.used).length
    for (const name of file.technologies) {
      const list = users.get(name) ?? []
      if (list.length && nodes[list[0]].project !== project && nodes.length + shared.size + reserve < limit)
        shared.add(name)
      list.push(index)
      users.set(name, list)
    }
  }
  if (!nodes.length) return {}
  const edges: [number, number][] = []
  for (const [file, i] of indices) {
    for (const neighbor of file.neighbors) {
      const j = indices.get(neighbor)
      if (j !== undefined && i < j) edges.push([i, j])
    }
  }
  for (const key of shared) {
    const list = users.get(key)!
    const label = key.slice(key.indexOf(':') + 1)
    const project = groups.find(g => list.some(i => nodes[i].project === g.project))!.project
    for (const index of list) edges.push([index, nodes.length])
    nodes.push({ project, color: brown, label })
  }
  return { graph: layoutHomeGraph(nodes, edges, owner) }
}

// At most one result per audience. Re-check eligibility and snapshot identity
// before consulting this cache, including on a hit.
const cache = new Map<boolean, { key: string, preview: Preview }>()

export async function readHomeGraph(db: Client, ranked: Project[], owner: boolean, brown: string): Promise<Preview> {
  const top = ranked.slice(0, 5)
  if (!top.length) return {}
  const { rows } = await db.query<{ id: string, commit_sha: string }>(`
    SELECT r.github_repo_id AS id, g.commit_sha
    FROM repositories r
    JOIN LATERAL (
      SELECT commit_sha FROM graph_snapshots
      WHERE github_repo_id = r.github_repo_id
      ORDER BY committed_at DESC, received_at DESC, commit_sha DESC LIMIT 1
    ) g ON true
    WHERE r.github_repo_id = ANY($1::bigint[]) AND ($2::boolean OR (
      r.visibility = 'public'
      AND r.verified_at BETWEEN statement_timestamp() - interval '48 hours' AND statement_timestamp()
    ))`, [top.map(p => p.id), owner])
  const commits = new Map(rows.map(row => [row.id, row.commit_sha]))
  const key = JSON.stringify([brown, top.map(p => [p.id, p.fullName, p.color, commits.get(p.id)])])
  const saved = cache.get(owner)
  if (saved?.key === key) return saved.preview

  const groups: Group[] = []
  const missingGraphs: string[] = []
  let failed = false
  for (const { id, fullName, color } of top) {
    const project = fullName.split('/')[1]
    const sha = commits.get(id)
    if (!sha) {
      if (owner) missingGraphs.push(project)
      continue
    }
    // Read one payload at a time and discard documents and raw graph IDs
    // before loading the next snapshot.
    try {
      const result = await db.query<{ payload_gzip: Buffer }>(
        'SELECT payload_gzip FROM graph_snapshots WHERE github_repo_id=$1 AND commit_sha=$2', [id, sha])
      const bytes = await decompress(result.rows[0].payload_gzip, { maxOutputLength: 64 * 1024 * 1024 })
      const snapshot: Snapshot = JSON.parse(bytes.toString('utf8'))
      if (snapshot.graph.schema_version !== 1 || snapshot.built_at_commit !== sha)
        throw Error('Snapshot graph tidak sesuai.')
      groups.push({ project, color, files: filesOf(snapshot) })
    } catch {
      failed = true
    }
  }
  const preview = combine(groups, owner, brown)
  if (missingGraphs.length) preview.missingGraphs = missingGraphs
  if (!failed) cache.set(owner, { key, preview })
  return preview
}
