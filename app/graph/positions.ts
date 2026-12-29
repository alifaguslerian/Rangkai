import type { GraphLink, GraphNode } from './types.ts'

// Top-down coordinates in the same 1360 × 640 space as the approved preview.
// Large communities occupy the middle. Smaller ones spiral around them.
function center(rank: number, count: number) {
  if (count === 1) return [680, 320]
  if (count === 2) return [rank ? 895 : 465, 320]
  const core = [[420, 300], [635, 210], [860, 340], [1010, 190], [530, 460], [515, 250], [710, 410]]
  if (rank < core.length) return core[rank]
  const angle = (rank - core.length) * 2.399963 + 0.48
  const distance = 0.71 + 0.29 * Math.sqrt((rank - core.length + 1) / (count - core.length))
  return [680 + 520 * Math.cos(angle) * distance, 320 + 250 * Math.sin(angle) * distance]
}

export function layout(nodes: GraphNode[], links: GraphLink[]): { x: number, y: number }[] {
  const count = nodes.length
  if (!count) return []
  if (count === 1) return [{ x: 680, y: 320 }]
  const index = new Map<string, number>()
  const sizes = new Map<number, number>()
  nodes.forEach(({ id, community }, i) => {
    index.set(id, i)
    sizes.set(community, (sizes.get(community) ?? 0) + 1)
  })
  const communities = [...sizes.keys()].sort((a, b) => sizes.get(b)! - sizes.get(a)! || a - b)
  const anchors = new Map(communities.map((c, rank) => [c, center(rank, communities.length)]))
  const degrees = new Int32Array(count)
  const edges: [number, number][] = []
  for (const link of links) {
    const a = index.get(link.source), b = index.get(link.target)
    if (a === undefined || b === undefined || a === b) continue
    degrees[a]++
    degrees[b]++
    edges.push([a, b])
  }

  let seed = 43
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const scale = Math.min(1, Math.sqrt(500 / count))
  const points = nodes.map(({ community }, i) => {
    const [cx, cy] = anchors.get(community)!
    const spread = Math.max(140, Math.sqrt(sizes.get(community)!) * 13)
    return {
      community, cx, cy, dx: 0, dy: 0,
      x: cx + (random() - .5) * spread,
      y: cy + (random() - .5) * spread * .75,
      radius: Math.min(10, 2 + degrees[i] ** .83 * .43),
    }
  })
  const springs = edges.map(([a, b]) => ({
    a, b, length: (Math.min(degrees[a], degrees[b]) < 3 ? 78 : 46) * scale,
    strength: nodes[a].community !== nodes[b].community ? .006 * scale :
      nodes[a].community === communities[0] ? .009 : .015,
  }))

  // A cell and its eight neighbours cover the entire repulsion radius.
  // Each point enters the linked list after comparing against earlier points.
  const cell = 60 * scale
  const columns = Math.ceil(1360 / cell) + 2
  const heads = new Int32Array(columns * (Math.ceil(640 / cell) + 2))
  const next = new Int32Array(count)
  const offsets = [-columns - 1, -columns, -columns + 1, -1, 0, 1, columns - 1, columns, columns + 1]
  const steps = Math.max(30, Math.round(140 * scale))
  const force = scale ** 3
  for (let step = 0; step < steps; step++) {
    const cooling = 1 - step / (steps * 1.04)
    for (const p of points) {
      p.dx = (p.cx - p.x) * .009
      p.dy = (p.cy - p.y) * .012
    }
    for (const s of springs) {
      const p = points[s.a], q = points[s.b], x = q.x - p.x, y = q.y - p.y
      const pull = (1 - s.length / (Math.sqrt(x*x + y*y) || 1)) * s.strength
      p.dx += x * pull
      p.dy += y * pull
      q.dx -= x * pull
      q.dy -= y * pull
    }
    heads.fill(-1)
    for (let i = 0; i < count; i++) {
      const p = points[i]
      const col = Math.floor(Math.max(0, Math.min(1359, p.x)) / cell)
      const row = Math.floor(Math.max(0, Math.min(639, p.y)) / cell)
      const slot = (row + 1) * columns + col + 1
      for (const offset of offsets) {
        for (let j = heads[slot + offset]; j !== -1; j = next[j]) {
          const q = points[j], x = q.x - p.x, y = q.y - p.y
          const squared = x*x + y*y + .1
          if (squared > cell * cell) continue
          const distance = Math.sqrt(squared)
          const overlap = (p.radius + q.radius + 9) * scale - distance
          const push = ((p.community === q.community ? 187 : 29) * force / squared +
            Math.max(0, overlap) * .5) / distance
          p.dx -= x * push
          p.dy -= y * push
          q.dx += x * push
          q.dy += y * push
        }
      }
      next[i] = heads[slot]
      heads[slot] = i
    }
    for (const p of points) {
      p.x = Math.max(29, Math.min(1331, p.x + cooling * Math.max(-10, Math.min(10, p.dx))))
      p.y = Math.max(46, Math.min(594, p.y + cooling * Math.max(-10, Math.min(10, p.dy))))
    }
  }
  return points.map(({ x, y }) => ({ x, y: (y - 320) * 1.1 + 320 }))
}
