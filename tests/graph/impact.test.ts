import { expect, test } from 'vitest'
import { affected, byFile, impactText } from '../../src/features/graph/impact.ts'
import { makeScene } from '../../src/features/graph/scene.ts'
import type { GraphData, GraphLink, GraphNode } from '../../src/features/graph/types.ts'

function node(id: string, kind = 'app'): GraphNode {
  return {
    id,
    label: id + '()',
    source_file: id + '.ts',
    source_location: 'L1',
    community: 0,
    community_name: 'Demo',
    kind,
  }
}
function edge(source: string, target: string, relation = 'calls', inferred = false): GraphLink {
  return { source, target, relation, confidence: inferred ? 'INFERRED' : 'EXTRACTED' }
}
const seed = node('root')
const data: GraphData = {
  repo: 'demo/example',
  sha: 'a'.repeat(40),
  impactVersion: 1,
  nodes: [
    seed,
    node('class'),
    node('method'),
    node('caller', 'config'),
    node('spec', 'test'),
    node('third'),
    node('unrelated'),
  ],
  links: [
    edge('root', 'class', 'contains'),
    edge('class', 'method', 'method'),
    { ...edge('caller', 'method', 'calls', true), source_file: 'call.ts', source_location: 'L3,L11' },
    edge('spec', 'caller', 'imports'),
    edge('third', 'spec'),
    edge('method', 'caller'),
    edge('unrelated', 'root', 'contains'),
    edge('unrelated', 'root', 'mentions'),
    edge('root', 'unrelated'),
  ],
}

test('member jadi titik awal, batas dua langkah dan perkiraan diwariskan sesuai jalur pertama', () => {
  const hits = affected(data, seed.id)
  expect(hits).toMatchObject([
    { id: 'caller', depth: 1, inferred: true, file: 'call.ts', location: 'L3,L11', relation: 'calls' },
    { id: 'spec', depth: 2, inferred: true, file: 'spec.ts', location: 'L1', test: true },
  ])
  expect(byFile(hits, true).map(([name]) => name)).toEqual(['spec.ts'])
  const text = impactText(data, seed, hits)
  expect(text).toContain('call.ts:L3,L11 — caller() [calls] → method() · langkah 1 · perkiraan')
  expect(text).toContain('Test\n- spec.ts:L1')
  expect(text).not.toContain('third.ts')
  const points = data.nodes.map((_, x) => ({ x, y: 0 }))
  expect(makeScene(data, points, {}, false, false).nodes.has('caller')).toBe(false)
  expect(makeScene(data, points, {}, false, false, hits).nodes.has('caller')).toBe(true)
})

test('node yang sudah dilalui sebagai override tetap bisa dilaporkan oleh relasi nyata', () => {
  const sample = {
    ...data,
    nodes: [{ ...seed, overrides: ['base'] }, node('base'), node('call'), node('child')],
    links: [
      edge('base', 'root'),
      edge('call', 'base'),
      edge('child', 'call', 'dynamic_import'),
      edge('root', 'child'),
    ],
  }
  expect(affected(sample, 'root').map((h) => [h.id, h.depth])).toEqual([
    ['base', 1],
    ['call', 1],
    ['child', 2],
  ])
  expect(affected({ ...sample, links: sample.links.slice(1) }, 'root').map((h) => h.id)).toEqual([
    'call',
    'child',
  ])
})

test('jalur lebih pendek menang, siklus dan relasi ganda tidak menggandakan node', () => {
  const hits = affected(
    {
      ...data,
      links: [
        edge('caller', 'root'),
        edge('spec', 'caller'),
        edge('spec', 'root', 'uses'),
        edge('root', 'spec'),
        edge('spec', 'root'),
      ],
    },
    'root',
  )
  expect(hits.map((h) => [h.id, h.depth, h.relation])).toEqual([
    ['caller', 1, 'calls'],
    ['spec', 1, 'uses'],
  ])
  expect(affected(data, 'third')).toEqual([])
  expect(impactText(data, seed, [])).toContain('Tidak ada node terdampak')
})
