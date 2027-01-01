import { createHmac, timingSafeEqual } from 'node:crypto'

export function authorize(request: Request, kind: 'graph' | 'backup') {
  const { GRAPH_SYNC_KEY, BACKUP_SYNC_KEY, CRON_SECRET, GITHUB_TOKEN } = process.env
  const key = kind === 'graph' ? GRAPH_SYNC_KEY : BACKUP_SYNC_KEY
  if (!key || key.trim().length < 32 || GRAPH_SYNC_KEY === BACKUP_SYNC_KEY ||
      key === CRON_SECRET || key === GITHUB_TOKEN) return 503
  const token = Buffer.from(request.headers.get('authorization') ?? '')
  const matches = (value: string) => {
    const expected = Buffer.from('Bearer ' + value)
    return token.length === expected.length && timingSafeEqual(token, expected)
  }
  if (matches(key)) return 0
  // A workflow credential can only upload to its own repository.
  const repo = request.headers.get('x-repository')
  if (kind !== 'graph' || !repo || !/^[\w-]+\/[\w.-]+$/.test(repo)) return 401
  const scoped = createHmac('sha256', key).update('rakitin:graph:v1:' + repo.toLowerCase()).digest('hex')
  return matches(scoped) ? 0 : 401
}

export function reply(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
