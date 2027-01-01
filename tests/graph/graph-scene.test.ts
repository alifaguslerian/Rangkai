import { expect, test } from 'vitest'
import { makeScene, adjacent } from '../../src/features/graph/scene.ts'
import type { GraphData } from '../../src/features/graph/types.ts'

const nodes = ['app', 'test', 'config', 'external'].map((kind, i) => ({
  id: String(i),
  kind,
  label: 'node' + i,
  community: i,
  community_name: kind,
  source_location: 'L1',
  source_file: kind === 'external' ? '' : kind + '.ts',
}))
const data: GraphData = {
  repo: 'sample/project',
  sha: 'a'.repeat(40),
  nodes,
  links: [
    ['0', '1', 'calls'],
    ['0', '1', 'imports'],
    ['2', '0', 'contains'],
    ['3', '0', 'calls'],
  ].map(([source, target, relation]) => ({ source, target, relation, confidence: 'EXTRACTED' })),
}
const points = nodes.map((_, x) => ({ x, y: 0 }))

test('filter menyembunyikan garis terkait dan membedakan pemanggil dari yang dipakai', () => {
  const visible = makeScene(data, points, {}, false, false)
  expect(visible.nodes.size).toBe(2)
  expect(visible.groups.size).toBe(2)
  expect(visible.links).toHaveLength(2)
  expect(adjacent(visible, '0').outgoing).toEqual(['1'])
  expect(adjacent(visible, '0').incoming).toEqual([])
  const full = makeScene(data, points, {}, true, true)
  expect(adjacent(full, '0').incoming).toEqual(['3'])
  expect(adjacent(full, '0').focus.has('2')).toBe(true)
})

test('nama bagian mengikuti file saat nomor komunitas berubah', () => {
  const next = { ...data, nodes: nodes.map((n) => ({ ...n, community: n.community + 100 })) }
  const scene = makeScene(next, points, { 'app.ts': 'Layanan' }, false, false)
  expect(scene.groups.get(100)?.name).toBe('Layanan')
})
