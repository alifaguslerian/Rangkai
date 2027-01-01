import type { Scene } from './scene.ts'

function newLinks(current: Scene, previous: Scene) {
  const counts = new Map<string, number>()
  const key = (edge: Scene['links'][number]) => JSON.stringify([edge.source, edge.target, edge.relation])
  for (const link of previous.links) {
    const id = key(link)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return current.links.filter(link => {
    const id = key(link)
    const n = counts.get(id)
    if (!n) return true
    counts.set(id, n - 1)
    return false
  })
}

export function compareScenes(now: Scene, before: Scene) {
  return {
    added: new Map([...now.nodes].filter(([id]) => !before.nodes.has(id))),
    removed: new Map([...before.nodes].filter(([id]) => !now.nodes.has(id))),
    plus: newLinks(now, before),
    minus: newLinks(before, now),
  }
}

export type Changes = ReturnType<typeof compareScenes>
