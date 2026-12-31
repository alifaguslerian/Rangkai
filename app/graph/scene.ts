import type { GraphData, GraphNode } from './types.ts'
import type { Hit } from './impact.ts'
import type { Changes } from './history-diff.ts'

const colors = ['#7498D6', '#6EBBA9', '#F4A351', '#E98375', '#B079B0', '#85B382', '#F4BE51']
export const libraryColor = '#AA9486'

export type Point = { x: number; y: number }
export type Group = { key: string; name: string; color: string; size: number }
export type Scene = {
  changes?: Changes
  sha?: string
  hits?: Hit[]
  nodes: Map<string, GraphNode & Point & { color: string; size: number }>
  links: GraphData['links']
  groups: Map<number, Group>
}

export function groupsFor(data: GraphData, aliases: Record<string, string>) {
  const buckets = new Map<number, GraphNode[]>()
  for (const node of data.nodes) {
    const members = buckets.get(node.community) ?? []
    members.push(node)
    buckets.set(node.community, members)
  }
  // Graphify can renumber communities. Match names to the most represented
  // source file and use a stable tie-breaker for sets sharing that file.
  const seen = new Set<string>()
  const groups = new Map<number, Group>()
  const ranked = [...buckets].sort((a, b) => b[1].length - a[1].length)
  for (const [rank, [id, members]] of ranked.entries()) {
    const files = new Map<string, number>()
    for (const { source_file: file } of members) if (file) files.set(file, (files.get(file) ?? 0) + 1)
    const main = [...files].sort(([a, n], [b, m]) => m - n || a.localeCompare(b))[0]?.[0]
    const first = members.map((n) => n.id).sort()[0]
    const key = main && !seen.has(main) ? main : 'node:' + first
    seen.add(key)
    const fallback = members.find((n) => n.community_name)?.community_name || main || members[0].label
    const name = Object.hasOwn(aliases, key) && typeof aliases[key] === 'string' ? aliases[key] : fallback
    const color = colors[rank % 7] + (rank < 7 ? '' : rank < 14 ? 'C9' : 'AB')
    groups.set(id, { key, name, color, size: 0 })
  }
  return groups
}

export function makeScene(
  data: GraphData,
  points: Point[],
  aliases: Record<string, string>,
  config: boolean,
  external: boolean,
  hits?: Hit[],
): Scene {
  const groups = groupsFor(data, aliases)
  const required = new Set(hits?.flatMap((h) => [h.id, h.edge.target]))
  const nodes: Scene['nodes'] = new Map()
  data.nodes.forEach((n, i) => {
    if (!required.has(n.id) && ((!external && n.kind === 'external') || (!config && n.kind === 'config')))
      return
    const group = groups.get(n.community)!
    group.size++
    nodes.set(n.id, {
      ...n,
      ...points[i],
      color: n.kind === 'external' ? libraryColor : group.color,
      size: 0,
    })
  })
  const links = data.links.filter((l) => nodes.has(l.source) && nodes.has(l.target))
  for (const l of links) {
    nodes.get(l.source)!.size++
    nodes.get(l.target)!.size++
  }
  for (const n of nodes.values()) n.size = Math.min(10, 2 + Math.pow(n.size, 0.83) * 0.43)
  for (const [k, g] of groups) if (!g.size) groups.delete(k)
  return { nodes, links, groups, hits }
}

export function adjacent(scene: Scene, id: string) {
  const incoming = new Set<string>(),
    outgoing = new Set<string>(),
    focus = new Set([id])
  for (const l of scene.links) {
    if (l.source !== id && l.target !== id) continue
    const other = l.source === id ? l.target : l.source
    focus.add(other)
    if (l.relation === 'contains' || other === id) continue
    if (l.source === id) outgoing.add(other)
    else incoming.add(other)
  }
  return { incoming: [...incoming], outgoing: [...outgoing], focus }
}
