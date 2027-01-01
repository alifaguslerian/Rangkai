import { expect, test } from 'vitest'
import { compareScenes } from '../../src/features/graph/history-diff.ts'
import { makeScene } from '../../src/features/graph/scene.ts'

function scene(ids: string[], edges: string[][], show = true) {
  const nodes = ids.map((id, community) => ({
    id, community, community_name: '', label: 'file', source_file: 'main.ts', source_location: 'L1',
    kind: id === 'lib' ? 'external' : 'app',
  }))
  const links = edges.map(([source, target, relation]) => ({ source, target, relation, confidence: 'EXTRACTED' }))
  return makeScene({ repo: 'test/example', sha: '', nodes, links }, nodes.map(() => ({ x: 0, y: 0 })), {}, false, show)
}

test('arsip node hilang terpisah dari data aktif dan ID yang tetap tidak ditandai', () => {
  const before = scene(['a', 'b'], [['a','b','calls']])
  const now = scene(['b', 'c'], [['b','c','imports']])
  const diff = compareScenes(now, before)
  expect([...diff.added.keys()]).toEqual(['c'])
  expect([...diff.removed.keys()]).toEqual(['a'])
  expect(diff.plus).toEqual(now.links)
  expect(diff.minus).toEqual(before.links)
  expect(now.nodes.has('a')).toBe(false)
  expect(before.nodes.has('c')).toBe(false)
})

test('arah, jenis dan jumlah relasi dihitung, perubahan nomor baris diabaikan', () => {
  const previous = scene(['a','b'], [['a','b','calls'], ['a','b','calls'], ['b','a','uses']])
  const current = scene(['a','b'], [['a','b','calls'], ['a','b','uses'], ['b','a','imports']])
  current.links[0].source_location = 'L70'
  const diff = compareScenes(current, previous)
  expect(diff.plus).toEqual(current.links.slice(1))
  expect(diff.minus).toEqual(previous.links.slice(1))
})

test('perbandingan mengikuti filter yang sama di kedua snapshot', () => {
  const before = scene(['a','lib'], [['a','lib','imports']], false)
  const after = scene(['a'], [], false)
  const diff = compareScenes(after, before)
  expect(diff.removed.size).toBe(0)
  expect(diff.minus).toHaveLength(0)
})
