import type { Client } from 'pg'
import { collectorClient, readCollectionState } from '../../server/collector/schedule.ts'
import { publicRepoIds } from '../../server/database/public.ts'
import { readHomeGraph } from './graph.ts'
import type { Day, HomeData } from './types.ts'

export const colors = ['#7498D6', '#6EBBA9', '#F4A351', '#E98375', '#B079B0', '#AA9486']
const dayMs = 86400000

type Row = {
  id: string
  full_name: string
  visibility: string
  daily: Record<string, number> | null
  views: string
  clones: string
  last: Date | null
}

export function colorSlots(ids: string[], previous: (string | null)[]) {
  const top = ids.slice(0, 5)
  const slots = Array.from({ length: 5 }, (_, i) => {
    const id = previous[i]
    return id && top.includes(id) ? id : null
  })
  for (const id of top) {
    if (!slots.includes(id)) slots[slots.indexOf(null)] = id
  }
  return slots
}

export async function readHome(db: Client, owner: boolean) {
  const audience = owner ? 'owner' : 'visitor'
  await db.query('BEGIN')
  try {
    const persistent = (await db.query("SELECT to_regclass('home_colors') IS NOT NULL AS ready")).rows[0].ready
    // READ COMMITTED memastikan pembaca kedua melihat alokasi warna terbaru setelah lock dilepas.
    if (persistent) await db.query('SELECT pg_advisory_xact_lock(724611, $1)', [owner ? 2 : 3])
    const ids = owner ? null : await publicRepoIds(db)
    const { rows } = await db.query<Row>(`
      SELECT r.github_repo_id AS id, r.full_name, r.visibility,
        COALESCE(SUM(t.total) FILTER (WHERE t.kind='views'),0) AS views,
        COALESCE(SUM(t.total) FILTER (WHERE t.kind='clones'),0) AS clones,
        jsonb_object_agg(to_char(t.day,'YYYY-MM-DD'),t.total)
          FILTER (WHERE t.kind='views') AS daily,
        (SELECT MAX(fetched_at) FROM collection_runs c
          WHERE c.github_repo_id=r.github_repo_id AND c.success) AS last
      FROM repositories r
      LEFT JOIN traffic_daily t USING (github_repo_id)
      WHERE $1::bigint[] IS NULL OR (
        r.github_repo_id=ANY($1) AND r.visibility='public'
        AND r.verified_at BETWEEN statement_timestamp()-interval '48 hours' AND statement_timestamp()
      )
      GROUP BY r.github_repo_id
      ORDER BY views DESC, clones DESC, r.github_repo_id`, [ids])
    const previous = Array<string | null>(5).fill(null)
    if (persistent) {
      const saved = await db.query('SELECT slot, github_repo_id FROM home_colors WHERE audience=$1', [audience])
      for (const row of saved.rows) previous[row.slot] = row.github_repo_id
    }
    const slots = colorSlots(rows.map(row => row.id), previous)
    if (persistent && slots.some((id, i) => id !== previous[i])) {
      await db.query(`INSERT INTO home_colors (audience, slot, github_repo_id)
        SELECT $1, (n-1)::smallint, id FROM unnest($2::bigint[]) WITH ORDINALITY AS p(id,n)
        ON CONFLICT (audience, slot) DO UPDATE SET github_repo_id=excluded.github_repo_id`, [audience, slots])
    }
    const state = owner ? await readCollectionState(db) : null
    await db.query('COMMIT')
    return { rows, slots, state }
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}

// Hanya ambil atribut profil publik. Jangan teruskan respons mentah ke browser.
async function github(path: string) {
  try {
    const response = await fetch('https://api.github.com' + path, {
      redirect: 'error', signal: AbortSignal.timeout(4500), next: { revalidate: 1800 },
    })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

async function profile(login: string, ids: string[]) {
  const languages = new Map<string, string>()
  if (!/^[a-z0-9-]+$/i.test(login)) return { name: '', bio: '', languages }
  const base = '/users/' + login
  const [user] = await Promise.all([
    github(base),
    (async () => {
      const remaining = new Set(ids)
      for (let page = 1; remaining.size; page++) {
        const list = await github(base + '/repos?type=owner&per_page=100&page=' + page)
        if (!Array.isArray(list)) break
        for (const repo of list) {
          if (repo?.private !== false || !remaining.delete(String(repo.id))) continue
          if (typeof repo.language === 'string') languages.set(String(repo.id), repo.language)
        }
        if (list.length < 100) break
      }
    })(),
  ])
  return { name: user?.name?.trim() || login, bio: user?.bio || '', languages }
}

export function summarize(rows: Row[], now = Date.now()) {
  const byDate = new Map<string, (number | null)[]>()
  const today = Math.floor(now / dayMs)
  let active = 0
  let last: Date | null = null
  for (const [i, row] of rows.entries()) {
    if (row.last && (!last || row.last > last)) last = row.last
    let seen = false
    for (const [date, count] of Object.entries(row.daily ?? {})) {
      const values = byDate.get(date) ?? Array<number | null>(6).fill(null)
      const group = Math.min(i, 5)
      values[group] = (values[group] ?? 0) + count
      byDate.set(date, values)
      const age = today - Date.parse(date) / dayMs
      if (age >= 1 && age <= 7 && count > 0) seen = true
    }
    if (seen) active++
  }
  const days: Day[] = []
  const week: number[] = []
  const baseline: number[] = []
  for (const date of [...byDate.keys()].sort()) {
    const countsByGroup = byDate.get(date)!
    const values = countsByGroup.map(count => count ?? 0)
    const missingGroups = countsByGroup.flatMap((count, i) => count === null && i < rows.length ? [i] : [])
    days.push(missingGroups.length ? { date, values, missingGroups } : { date, values })
    const age = today - Date.parse(date) / dayMs
    if (age < 1 || age > 35) continue
    const counts = age <= 7 ? week : baseline
    counts.push(values.reduce((a, b) => a + b, 0))
  }
  const result = { days, active, last: last?.toISOString() ?? null }
  if (week.length !== 7 || baseline.length < 14) return { ...result, ratio: null }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const previous = mean(baseline)
  if (previous === 0)
    return { ...result, ratio: null, extreme: mean(week) ? 'high' as const : 'low' as const }
  return { ...result, ratio: mean(week) / previous }
}

async function loadHome(owner: boolean) {
  const db = collectorClient()
  try {
    await db.connect()
    const stats = await readHome(db, owner)
    const top = stats.rows.slice(0, 5).map(({ id, full_name }) => ({
      id, fullName: full_name, color: colors[stats.slots.indexOf(id)],
    }))
    // Jangan tahan lock warna selama membaca dan menata snapshot.
    const map = await readHomeGraph(db, top, owner, colors[5]).catch(() => ({}))
    return { ...stats, map }
  } finally {
    await db.end()
  }
}

export async function getHomeData(owner: boolean): Promise<HomeData> {
  try {
    const { rows, slots, state, map } = await loadHome(owner)
    const login = process.env.GITHUB_USERNAME?.trim() || rows[0]?.full_name.split('/')[0] || ''
    const { name, bio, languages } = await profile(login, rows.map(r => r.id))
    const projects = rows.map(row => {
      const slot = slots.indexOf(row.id)
      return {
        name: row.full_name.split('/')[1], fullName: row.full_name,
        language: languages.get(row.id) ?? '', private: row.visibility !== 'public',
        views: Number(row.views), clones: Number(row.clones), color: colors[slot < 0 ? 5 : slot],
      }
    })
    return {
      ...summarize(rows), ...map, projects, name, login, bio,
      warning: state?.warn ? 'Sebagian statistik belum diperbarui. Coba tarik sekarang.' : null,
      retry: state?.retry ?? false,
    }
  } catch {
    return {
      name: '', login: '', bio: '', projects: [], days: [], last: null, ratio: null, active: 0,
      warning: 'Statistik belum bisa dimuat. Coba lagi nanti.', retry: false,
    }
  }
}
