import { expect, test } from 'vitest'
import { layout } from '../../src/features/graph/positions.ts'
import type { GraphNode, GraphLink } from '../../src/features/graph/types.ts'

function node(index: number, community: number): GraphNode {
  return {
    id: String(index), label: 'sample', community, kind: 'app',
    community_name: '', source_file: 'sample.ts', source_location: 'L1',
  }
}

function edge(source: number, target: number): GraphLink {
  return { source: String(source), target: String(target), relation: 'calls', confidence: 'EXTRACTED' }
}

test('layout menangani graph kosong, node tunggal dan referensi yang tidak ada', () => {
  expect(layout([], [])).toEqual([])
  expect(layout([node(0, 7)], [])).toEqual([{ x: 680, y: 320 }])
  const nodes = [node(0, 7), node(1, 42)]
  expect(layout(nodes, [edge(0, 0), edge(1, 3)])).toEqual(layout(nodes, []))
})

test('layout deterministik, tidak memutasi data dan menjaga kedekatan satu bagian', () => {
  const nodes = [node(0, 99), node(1, 42), node(2, 99), node(3, 42)]
  const links = [edge(0, 2), edge(1, 3)]
  const previous = structuredClone({ nodes, links })
  const positions = layout(nodes, links)
  expect(positions).toEqual(layout(nodes, links))
  expect({ nodes, links }).toEqual(previous)
  const distance = (i: number, j: number) => Math.hypot(
    positions[i].x - positions[j].x, positions[i].y - positions[j].y)
  expect(distance(0, 2)).toBeLessThan(distance(0, 1))
  expect(distance(1, 3)).toBeLessThan(distance(1, 2))
})

test('5.000 node dan 15.000 garis berada di dalam kanvas', () => {
  const nodes = Array.from({ length: 5000 }, (_, i) => node(i, i % 50))
  const links = Array.from({ length: 15000 }, (_, i) =>
    edge(i % 5000, (i + [50, 150, 251][i % 3]) % 5000))
  const positions = layout(nodes, links)
  expect(positions).toHaveLength(nodes.length)
  expect(positions.every(p => p.x > 0 && p.x < 1360 && p.y > 0 && p.y < 640)).toBe(true)
  expect(new Set(positions.map(p => p.x + ':' + p.y)).size).toBe(nodes.length)
})
