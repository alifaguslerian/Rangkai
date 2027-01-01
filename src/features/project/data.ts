import type { Client } from 'pg'
import { colors } from '../home/data.ts'
import { withOwnerDb } from '../../server/owner.ts'

type RecordRow = {
  id: string, full_name: string, description: string | null, slot: number | null,
  views: Record<string, number> | null, clones: Record<string, number> | null
}

export async function readProject(db: Client, name: string, owner: boolean) {
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(name) || name === '.' || name === '..') return null
  const { rows } = await db.query<RecordRow>(`
    SELECT r.github_repo_id AS id, r.full_name, r.description, c.slot,
      jsonb_object_agg(to_char(t.day,'YYYY-MM-DD'),t.total) FILTER (WHERE t.kind='views') AS views,
      jsonb_object_agg(to_char(t.day,'YYYY-MM-DD'),t.total) FILTER (WHERE t.kind='clones') AS clones
    FROM repositories r
    LEFT JOIN traffic_daily t USING (github_repo_id)
    LEFT JOIN home_colors c ON c.github_repo_id=r.github_repo_id AND c.audience=$2
    WHERE lower(split_part(r.full_name,'/',2))=lower($1)
      AND ($3::boolean OR (r.visibility='public'
        AND r.verified_at BETWEEN statement_timestamp()-interval '48 hours' AND statement_timestamp()))
    GROUP BY r.github_repo_id,c.slot ORDER BY r.archived, r.verified_at DESC NULLS LAST LIMIT 1`,
    [name, owner ? 'owner' : 'visitor', owner])
  const row = rows[0]
  if (!row) return null
  const series = (values: Record<string, number> | null) =>
    Object.entries(values ?? {}).sort(([a],[b]) => a.localeCompare(b)).map(([date,v]) => ({date,values:[v]}))
  return { id: row.id, name: row.full_name.split('/')[1], fullName: row.full_name,
    description: row.description, color: colors[row.slot ?? 5], views: series(row.views), clones: series(row.clones) }
}

export function getProject(name: string, owner: boolean) {
  return withOwnerDb(db => readProject(db, name, owner))
}
