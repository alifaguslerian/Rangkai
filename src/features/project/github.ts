import { Buffer } from 'node:buffer'

export type ProjectInfo = {
  sha: string
  committedAt: string | null
  folders: string[]
  readme: string | null
  readmePath: string
  manifests: Record<string, string>
  languages: string[]
  partial: boolean
}

type Entry = { path: string, type: string, mode: string, sha: string, size?: number }
const shaPattern = /^[a-f0-9]{40}$/
const manifest = /^(package\.json|tsconfig\.json|requirements[^/]*\.txt|pyproject\.toml|composer\.json|pubspec\.yaml|go\.mod|Cargo\.toml|Gemfile|pom\.xml|build\.gradle(?:\.kts)?|[^/]+\.[cf]sproj)$/i
const validPath = (path: string) => path && !/[\\\x00-\x1f]/.test(path) &&
  path.split('/').every(part => part && part !== '.' && part !== '..')

export async function fetchProject(fullName: string, owner: boolean, expectedId: string): Promise<ProjectInfo | null> {
  if (!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(fullName) || !validPath(fullName)) return null
  const root = 'https://api.github.com/repos/' + fullName
  const token = process.env.GITHUB_TOKEN
  const deadline = AbortSignal.timeout(15000)

  async function request(path: string, authenticated: boolean, cache = false) {
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
    if (authenticated && token) headers.Authorization = 'Bearer ' + token
    return fetch(root + path, {
      headers, redirect: 'error', signal: deadline,
      ...(cache ? { next: { revalidate: 900 } } : { cache: 'no-store' as const }),
    })
  }

  // Otorisasi selalu dicek ulang, termasuk saat file publik sudah ada di cache.
  let meta = await request('', owner)
  if (owner && token && [401, 403, 404].includes(meta.status)) meta = await request('', false)
  if (meta.status === 404 || meta.status === 410) return null
  if (!meta.ok) throw new Error('Metadata GitHub tidak tersedia.')
  const repo = await meta.json()
  const isPublic = repo.private === false && repo.visibility === 'public'
  if (String(repo.id) !== expectedId || (!owner && !isPublic)) return null
  const result: ProjectInfo = {
    sha: '', committedAt: null, folders: [], readme: null, readmePath: '',
    manifests: {}, languages: [], partial: false,
  }

  // Token traffic bisa tidak memiliki izin Contents. Gunakan akses anonim
  // untuk file publik jika commit pertama tidak bisa dibaca dengan token.
  let auth = owner && !!token
  let commits = await request('/commits?per_page=1', auth)
  if (auth && isPublic && [401, 403, 404].includes(commits.status)) {
    auth = false
    commits = await request('/commits?per_page=1', auth)
  }
  if (commits.status === 409) return result
  if (!commits.ok) return { ...result, partial: true }
  const latest = (await commits.json())[0]
  if (!shaPattern.test(latest?.sha) || !shaPattern.test(latest.commit?.tree?.sha))
    return { ...result, partial: true }
  result.sha = latest.sha
  const date = latest.commit.committer?.date
  if (Number.isFinite(Date.parse(date))) result.committedAt = date

  async function read(path: string) {
    const response = await request(path, auth, isPublic && !auth)
    if (response.ok) return response.json()
    result.partial = true
    return null
  }
  const [tree, languages] = await Promise.all([
    read('/git/trees/' + latest.commit.tree.sha + '?recursive=1'),
    read('/languages'),
  ])
  result.languages = Object.keys(languages ?? {})
  if (!Array.isArray(tree?.tree)) return { ...result, partial: true }
  const entries: Entry[] = tree.tree.filter((item: Entry) => validPath(item.path))
  const folders = entries.filter(e => e.type === 'tree').map(e => e.path)
  result.folders = folders.slice(0, 2000)
  if (tree.truncated || folders.length > result.folders.length) result.partial = true
  const files = entries.filter(e => e.type === 'blob' && /^100(644|755)$/.test(e.mode) && shaPattern.test(e.sha))
  const readme = ['.github/', '', 'docs/'].map(dir =>
    files.find(e => e.path.startsWith(dir) && /^readme(?:\.(md|markdown|txt|rst))?$/i.test(e.path.slice(dir.length)))
  ).find(Boolean)
  const dependencies = files.filter(e => manifest.test(e.path.split('/').at(-1)!) &&
      !/(^|\/)(node_modules|vendor|dist|build)\//.test(e.path))
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length)
  if (dependencies.length > 16) result.partial = true
  const selected = dependencies.slice(0, 16)
  if (readme) selected.unshift(readme)
  for (let i = 0; i < selected.length; i += 4) {
    await Promise.all(selected.slice(i, i + 4).map(async file => {
      const limit = file === readme ? 512 * 1024 : 128 * 1024
      if (file.size === undefined || file.size > limit) { result.partial = true; return }
      const blob = await read('/git/blobs/' + file.sha)
      if (blob?.encoding !== 'base64' || typeof blob.content !== 'string') { result.partial = true; return }
      const text = Buffer.from(blob.content, 'base64').toString('utf8')
      if (file === readme) {
        result.readme = text
        result.readmePath = file.path
      } else result.manifests[file.path] = text
    }))
  }
  return result
}
