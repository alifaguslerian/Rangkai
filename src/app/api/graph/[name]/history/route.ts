import { isOwner, withOwnerDb } from '../../../../../server/owner.ts'
import { readHistory, type GraphHistory } from '../../../../../features/graph/history-data.ts'

const headers = { 'Cache-Control': 'private, no-store' }
const empty = (status: number) => new Response(null, { status, headers })
type Context = { params: Promise<{ name: string }> }

// Serialisasi per baris agar dua snapshot besar tidak menjadi satu string.
function* array(items: unknown[]) {
  yield '['
  for (const [i, item] of items.entries()) yield (i ? ',' : '') + JSON.stringify(item)
  yield ']'
}

function* frame({ data, points }: Pick<GraphHistory, 'data' | 'points'>) {
  yield '"data":{"repo":' + JSON.stringify(data.repo) + ',"sha":' + JSON.stringify(data.sha)
  yield ',"impactVersion":' + (data.impactVersion ?? 0) + ',"nodes":'
  yield* array(data.nodes)
  yield ',"links":'
  yield* array(data.links)
  yield '},"points":'
  yield* array(points)
}

function* json(history: GraphHistory) {
  yield '{"timeline":'
  yield* array(history.timeline)
  yield ','
  yield* frame(history)
  if (history.previous) {
    yield ',"previous":{'
    yield* frame(history.previous)
    yield '}'
  }
  yield '}'
}

function stream(history: GraphHistory) {
  const encoder = new TextEncoder()
  const iterator = json(history)
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      let batch = ''
      while (batch.length < 32768) {
        const next = iterator.next()
        if (next.done) break
        batch += next.value
      }
      if (batch) controller.enqueue(encoder.encode(batch))
      else controller.close()
    },
  }), { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } })
}

async function respond(request: Request, context: Context, tidy: boolean) {
  try {
    if (!await isOwner()) return empty(404)
    const url = new URL(request.url)
    if (tidy) {
      const host = request.headers.get('host') ?? url.host
      const protocol = process.env.VERCEL ? 'https:' : url.protocol
      if (request.headers.get('origin') !== protocol + '//' + host) return empty(403)
    }
    const sha = url.searchParams.get('sha') ?? undefined
    if ((tidy || sha !== undefined) && !/^[0-9a-f]{40}$/.test(sha ?? '')) return empty(404)
    const { name } = await context.params
    const history = await withOwnerDb(db => readHistory(db, name, sha, tidy))
    if (history === null) return empty(404)
    if (history === undefined) return empty(204)
    if (history === 'stale') return empty(409)
    return stream(history)
  } catch {
    return empty(503)
  }
}

export function GET(request: Request, context: Context) {
  return respond(request, context, false)
}

export function POST(request: Request, context: Context) {
  return respond(request, context, true)
}
