export type Kind = 'views' | 'clones'
export const kinds = ['views', 'clones'] as const
export type Repo = {
  id: number
  full_name: string
  description: string | null
  archived: boolean
  owner: { id: number }
  private: boolean
  visibility: string
  fork: boolean
}

export class CollectionError extends Error {}

async function request(token: string, path: string) {
  const response = await fetch('https://api.github.com' + path, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) {
    const hint = response.status === 401 ? 'Cek masa berlaku token.'
      : response.headers.get('x-ratelimit-remaining') === '0' ? 'Kuota API habis.'
      : 'Cek akses repo dan izin Administration read.'
    throw new CollectionError('GitHub HTTP ' + response.status + '. ' + hint)
  }
  return response
}

export async function listPublic(token: string) {
  const user = await (await request(token, '/user')).json()
  if (!Number.isSafeInteger(user?.id)) throw new CollectionError('Identitas GitHub tidak valid.')
  const repos = new Map<number, Repo>()
  for (let page = 1; ; page++) {
    const response = await request(token,
      '/user/repos?affiliation=owner&visibility=public&sort=full_name&per_page=100&page=' + page)
    const batch: Repo[] = await response.json()
    if (!Array.isArray(batch)) throw new CollectionError('Daftar repo tidak valid.')
    for (const repo of batch) {
      if (repo.private !== false || repo.visibility !== 'public' || repo.fork !== false ||
          repo.owner?.id !== user.id) continue
      if (!Number.isSafeInteger(repo.id) || !/^[\w.-]+\/[\w.-]+$/.test(repo.full_name))
        throw new CollectionError('Identitas repo tidak valid.')
      repos.set(repo.id, repo)
    }
    if (!response.headers.get('link')?.includes('rel="next"')) break
  }
  return { owner: user.id as number, repos: [...repos.values()] }
}

const dayMs = 86400000
const dateKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export function windowDays(now: Date) {
  return Array.from({ length: 14 }, (_, i) => dateKey(now.getTime() - (13 - i) * dayMs))
}

type Counts = { count: number, uniques: number }
function valid(row: Counts) {
  return Number.isSafeInteger(row?.count) && Number.isSafeInteger(row.uniques)
    && row.uniques >= 0 && row.count >= row.uniques
}

export function normalize(body: Counts & Partial<Record<Kind, (Counts & { timestamp: string })[]>>,
                          kind: Kind, now: Date) {
  const rows = body?.[kind]
  const invalid = new CollectionError('Data traffic GitHub tidak valid.')
  if (!valid(body) || !Array.isArray(rows)) throw invalid
  const expected = windowDays(now)
  const days = new Map<string, Counts>()
  let total = 0
  for (const row of rows) {
    if (!valid(row) || !Number.isFinite(Date.parse(row.timestamp))) throw invalid
    const day = dateKey(Date.parse(row.timestamp))
    if (days.has(day) || day > expected.at(-1)!) throw invalid
    days.set(day, { count: row.count, uniques: row.uniques })
    total += row.count
  }
  if (total !== body.count) throw invalid
  // Respons lengkap bisa tertinggal. Jangan mengarang nol setelah rentang GitHub.
  const dates = [...days.keys()].sort()
  if (dates.length < 14 && (!dates.length || dates[0] >= expected[0])) {
    for (const day of expected) {
      if (!days.has(day)) days.set(day, { count: 0, uniques: 0 })
    }
  }
  return { total, uniques: body.uniques, days: [...days].sort(([a], [b]) => a.localeCompare(b)) }
}

export async function traffic(token: string, repo: Repo, kind: Kind, now: Date) {
  const response = await request(token, '/repos/' + repo.full_name + '/traffic/' + kind + '?per=day')
  return normalize(await response.json(), kind, now)
}
