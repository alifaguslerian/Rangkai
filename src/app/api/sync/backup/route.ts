import { withOwnerDb } from '../../../../server/owner.ts'
import { encode, exportStats } from '../../../../server/database/backup.ts'
import { authorize, reply } from '../../../../server/sync-auth.ts'

export function HEAD() { return reply(405) }

export async function GET(request: Request) {
  const denied = authorize(request, 'backup')
  if (denied) return reply(denied)
  try {
    const data = await encode(await withOwnerDb(exportStats))
    return new Response(new Uint8Array(data), { headers: {
      'Cache-Control': 'private, no-store', 'Content-Type': 'application/gzip',
    } })
  } catch { return reply(503) }
}
