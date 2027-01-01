import { timingSafeEqual } from 'node:crypto'
import { runCollection } from '../../../../server/collector/schedule.ts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

function response(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

// Next.js menyediakan HEAD otomatis untuk GET. HEAD tidak boleh memicu penarikan.
export function HEAD() {
  return response(405)
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.trim().length < 16 || secret === process.env.GITHUB_TOKEN)
    return response(503)
  const token = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from('Bearer ' + secret)
  if (token.length !== expected.length || !timingSafeEqual(token, expected)) return response(401)

  try {
    const result = await runCollection('cron')
    if (result.status === 'running') return response(409)
    if (result.status === 'completed' && result.failed) return response(502)
    return response(204)
  } catch {
    return response(503)
  }
}
