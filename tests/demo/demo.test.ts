import { expect, test } from 'vitest'
import { demoHome, demoProject } from '../../src/features/demo/data.ts'
import { makePacket } from '../../src/features/context/packet.ts'
import { affected } from '../../src/features/graph/impact.ts'

test('demo memakai data fiktif yang konsisten di Home, detail, graph dan paket', () => {
  const home = demoHome()
  expect(home.projects.length).toBeGreaterThan(5)
  const mapped = new Set(home.graph!.nodes.map(n => n.project).filter(Boolean))
  expect(mapped).toEqual(new Set(home.projects.slice(0, 5).map(p => p.name)))
  for (const [i, summary] of home.projects.entries()) {
    const { project, snapshot, frames } = demoProject(summary.name)!
    expect(project.fullName).toBe('demo/' + summary.name)
    expect(project.views).toEqual(home.days.map(({date, values}) => ({date, values: [values[i]]})))
    for (const metric of ['views', 'clones'] as const) {
      expect(project[metric].reduce((sum, day) => sum + day.values[0], 0)).toBe(summary[metric])
    }
    expect(snapshot.sha).toBe(frames.at(-1)!.data.sha)
    expect(makePacket(snapshot).text).toContain('Project fiktif untuk demo Rakitin')
  }
  expect(demoProject('project-di-luar-demo')).toBeUndefined()
})

test('snapshot demo saling terhubung dan mempertahankan posisi node lama', () => {
  const { frames, snapshot } = demoProject('peta-kota')!
  expect(frames.length).toBeGreaterThan(1)
  expect(affected(snapshot, 'bukaRute').some(hit => hit.depth === 2)).toBe(true)
  const positions = new Map()
  for (const { data, timeline, points, previous } of frames) {
    expect(timeline.map(entry => entry.sha)).toEqual(frames.map(frame => frame.data.sha))
    expect(points).toHaveLength(data.nodes.length)
    const ids = new Set(data.nodes.map(n => n.id))
    expect(ids.size).toEqual(data.nodes.length)
    expect(data.links.every(edge => ids.has(edge.source) && ids.has(edge.target))).toBe(true)
    expect(ids.size).toBeGreaterThan(previous?.data.nodes.length ?? 0)
    data.nodes.forEach(({ id }, i) => {
      if (positions.has(id)) expect(points[i]).toEqual(positions.get(id))
      positions.set(id, points[i])
    })
  }
})
