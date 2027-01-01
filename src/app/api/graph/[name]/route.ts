import { isOwner, withOwnerDb } from '../../../../server/owner.ts'
import { readGraph } from '../../../../features/graph/data.ts'
import type { GraphData } from '../../../../features/graph/types.ts'

const headers = { 'Cache-Control': 'private, no-store' }
const empty = (status: number) => new Response(null, { status, headers })

// Serialisasi bertahap agar tidak perlu menyalin seluruh graph ke satu string.
function* chunks(graph: GraphData) {
  const encoder = new TextEncoder()
  let batch = '{"repo":' + JSON.stringify(graph.repo) + ',"sha":' + JSON.stringify(graph.sha)
  batch += ',"impactVersion":' + JSON.stringify(graph.impactVersion ?? 0)
  for (const key of ['nodes', 'links'] as const) {
    batch += ',"' + key + '":['
    for (const [index, item] of graph[key].entries()) {
      batch += (index ? ',' : '') + JSON.stringify(item)
      if (batch.length >= 32_768) {
        yield encoder.encode(batch)
        batch = ''
      }
    }
    batch += ']'
  }
  yield encoder.encode(batch + '}')
}

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  try {
    if (!await isOwner()) return empty(404)
    const { name } = await params
    const graph = await withOwnerDb(db => readGraph(db, name))
    if (graph === null) return empty(404)
    if (!graph) return empty(204)
    const iterator = chunks(graph)
    return new Response(new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = iterator.next()
        if (next.done) controller.close()
        else controller.enqueue(next.value)
      },
    }), { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } })
  } catch {
    return empty(503)
  }
}
