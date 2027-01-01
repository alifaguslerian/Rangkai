import { expect, test } from 'vitest'
import type { GraphLink, GraphNode } from '../../src/features/graph/types.ts'
import { projectMap } from '../../src/features/context/map.ts'

function node(id: string, file: string, community: number, label = 'run()', kind = 'app'): GraphNode {
  return { id, label, kind, source_file: file, source_location: 'L1', community, community_name: 'hidden.test.ts' }
}

function link(source: string, target: string, confidence = 'EXTRACTED'): GraphLink {
  return { source, target, relation: 'calls', confidence }
}

test('peta merangkum bagian dari file aplikasi dan hubungan nyata', () => {
  const nodes = [
    node('isolated', 'export.ts', 2), node('fromId', 'main.ts', 0, 'main()'),
    node('toId', 'db.ts', 1, 'read()'), node('otherId', 'util.ts', 0),
    node('testId', 'private.test.ts', 0, 'secret()', 'test'),
  ]
  const lines = projectMap(nodes, [link('fromId', 'toId', 'INFERRED'), link('testId', 'fromId'), link('fromId', 'unknown')])
  expect(lines).toHaveLength(3)
  expect(lines[0]).toContain('main.ts')
  expect(lines[0]).toContain('memanggil db.ts')
  expect(lines[0]).toContain('perkiraan')
  expect(lines[0]).toContain('main()')
  expect(lines[1]).toContain('relasi dari main.ts (perkiraan)')
  expect(lines[2]).toContain('export.ts')
  expect(lines.join(' ')).not.toMatch(/test\.ts|secret|fromId|toId|unknown/)
})

test('peta tanpa komunitas tetap memisahkan file dan memilih bukti langsung', () => {
  const nodes = [node('a', 'src/a.ts', -1), node('b', 'src/b.ts', -1), node('c', 'src/c.ts', -1)]
  const lines = projectMap(nodes, [link('a', 'b', 'INFERRED'), link('a', 'c')])
  expect(lines).toHaveLength(3)
  expect(lines[0]).toContain('memanggil src/c.ts')
  expect(lines[0]).not.toContain('perkiraan')
})

test('tanpa file app, tanpa keluaran. Nama berisi markup tidak menjadi instruksi Markdown', () => {
  expect(projectMap([node('a', 'config.ts', 1, 'x', 'config')], [])).toEqual([])
  const lines = projectMap([node('a', 'app/[name]/page.tsx', 1, '<img src=x>\n# Title')], [])
  expect(lines).toHaveLength(1)
  expect(lines[0]).toContain('app/[name]/page.tsx')
  expect(lines[0]).not.toMatch(/[<>\n#]/)
})
