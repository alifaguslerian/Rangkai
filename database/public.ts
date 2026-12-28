import type { Client } from 'pg'

// Evaluasi ulang saat dibaca, termasuk ketika collector sedang mati.
export async function publicRepoIds(db: Client) {
  const result = await db.query<{ github_repo_id: string }>(`
    SELECT github_repo_id FROM repositories
    WHERE visibility = 'public'
      AND verified_at BETWEEN statement_timestamp() - interval '48 hours'
                          AND statement_timestamp()
    ORDER BY github_repo_id`)
  return result.rows.map(row => row.github_repo_id)
}
