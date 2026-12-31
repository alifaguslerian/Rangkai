import type { GraphData, GraphLink, GraphNode } from './types.ts'

// Graphify 0.9.136, default affected relations (depth 2). The order of
// incoming links breaks ties between multiple equally short paths.
const relations = new Set([
  'calls',
  'indirect_call',
  'references',
  'imports',
  'imports_from',
  'dynamic_import',
  're_exports',
  'inherits',
  'extends',
  'implements',
  'uses',
  'mixes_in',
  'embeds',
  'defines',
  'requires',
])

export type Hit = {
  id: string
  label: string
  depth: 1 | 2
  relation: string
  file: string
  location: string
  test: boolean
  inferred: boolean
  via: string
  edge: GraphLink
}

type Visit = { node: GraphNode; depth: 0 | 1 | 2; inferred: boolean }

export function affected(data: GraphData, seed: string): Hit[] {
  const nodes = new Map(data.nodes.map((n) => [n.id, n]))
  const root = nodes.get(seed)
  if (!root) return []
  const incoming = new Map<string, GraphLink[]>()
  const children = new Map<string, GraphLink[]>()
  for (const link of data.links) {
    if (link.relation === 'method' || link.relation === 'contains') {
      const items = children.get(link.source) ?? []
      items.push(link)
      children.set(link.source, items)
    } else if (relations.has(link.relation)) {
      const items = incoming.get(link.target) ?? []
      items.push(link)
      incoming.set(link.target, items)
    }
  }
  const seen = new Set([seed])
  const queue: Visit[] = [{ node: root, depth: 0, inferred: false }]
  // Members of a file/class are also starting points, never hits by containment.
  for (const entry of queue) {
    for (const edge of children.get(entry.node.id) ?? []) {
      const node = nodes.get(edge.target)
      if (!node || seen.has(node.id)) continue
      seen.add(node.id)
      queue.push({ node, depth: 0, inferred: entry.inferred || edge.confidence === 'INFERRED' })
    }
  }
  const hits: Hit[] = []
  // An overridden member is traversed at no cost, but a real incoming
  // dependency on that same member can still produce a reportable hit.
  const overrides: Visit[] = []
  const unreported = new Set<string>()
  let index = 0
  while (index < queue.length || overrides.length) {
    const entry = overrides.pop() ?? queue[index++]
    if (entry.depth === 2) continue
    const { node, inferred } = entry
    for (const id of node.overrides ?? []) {
      const base = nodes.get(id)
      if (!base || seen.has(id)) continue
      seen.add(id)
      unreported.add(id)
      overrides.push({ node: base, depth: entry.depth, inferred })
    }
    for (const edge of incoming.get(node.id) ?? []) {
      const source = nodes.get(edge.source)
      if (!source) continue
      const traversed = unreported.delete(source.id)
      if (!traversed && seen.has(source.id)) continue
      seen.add(source.id)
      const depth = entry.depth === 0 ? 1 : 2
      const estimate = inferred || edge.confidence === 'INFERRED'
      const file = (edge.source_location && edge.source_file) || source.source_file || '-'
      hits.push({
        id: source.id,
        label: source.label || source.id,
        depth,
        relation: edge.relation,
        file,
        location: edge.source_location || source.source_location || '',
        test: source.kind === 'test',
        via: node.label || node.id,
        inferred: estimate,
        edge,
      })
      if (!traversed && depth === 1) queue.push({ node: source, depth, inferred: estimate })
    }
  }
  return hits
}

export function byFile(hits: Hit[], test: boolean) {
  const groups = new Map<string, Hit[]>()
  for (const hit of hits) {
    if (hit.test !== test) continue
    const list = groups.get(hit.file) ?? []
    list.push(hit)
    groups.set(hit.file, list)
  }
  return [...groups.entries()]
}

export function impactText(data: GraphData, seed: GraphNode, hits: Hit[]) {
  const lines = [
    data.repo + ' @ ' + data.sha,
    'Dampak perubahan ' + seed.label + ' (' + seed.id + ')',
    [seed.source_file, seed.source_location].filter(Boolean).join(':'),
  ]
  if (!hits.length) lines.push('Tidak ada node terdampak dalam 2 langkah.')
  for (const test of [false, true]) {
    const files = byFile(hits, test)
    if (!files.length) continue
    lines.push('', test ? 'Test' : 'Kode dan dokumen')
    for (const [file, list] of files) {
      for (const h of list) {
        const where = file + (h.location ? ':' + h.location : '')
        lines.push(
          '- ' +
            where +
            ' — ' +
            h.label +
            ' [' +
            h.relation +
            '] → ' +
            h.via +
            ' · langkah ' +
            h.depth +
            (h.inferred ? ' · perkiraan' : ''),
        )
      }
    }
  }
  return lines.join('\n')
}
