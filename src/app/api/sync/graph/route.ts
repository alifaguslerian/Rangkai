import { limit, parsePart, receive } from '../../../../server/database/graph.ts'
import { withOwnerDb } from '../../../../server/owner.ts'
import { authorize, reply } from '../../../../server/sync-auth.ts'

export async function POST(request: Request) {
  const denied = authorize(request, 'graph')
  if (denied) return reply(denied)
  const part = parsePart(request.headers)
  if (!part || !request.body) return reply(400)
  try {
    const reader = request.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) {
        await reader.cancel()
        return reply(413)
      }
      chunks.push(value)
    }
    return reply(await withOwnerDb(db => receive(db,part,Buffer.concat(chunks))))
  } catch { return reply(503) }
}
