import { timingSafeEqual } from 'node:crypto'

export function authorize(request: Request, kind: 'graph' | 'backup') {
  const { GRAPH_SYNC_KEY, BACKUP_SYNC_KEY, CRON_SECRET, GITHUB_TOKEN } = process.env
  const key = kind === 'graph' ? GRAPH_SYNC_KEY : BACKUP_SYNC_KEY
  if (!key || key.trim().length < 32 || GRAPH_SYNC_KEY === BACKUP_SYNC_KEY ||
      key === CRON_SECRET || key === GITHUB_TOKEN) return 503
  const token = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from('Bearer ' + key)
  return token.length === expected.length && timingSafeEqual(token, expected) ? 0 : 401
}

export function reply(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
