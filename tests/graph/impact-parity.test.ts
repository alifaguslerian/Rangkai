import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import type { Client } from 'pg'
import { expect, test } from 'vitest'
import { readGraph } from '../../src/features/graph/data.ts'
import { affected } from '../../src/features/graph/impact.ts'

type Oracle = {
  sha: string
  payload: string
  commands: Record<string, string[]>
  expected: Record<string, [string, number, string, string, string][]>
}

// Requires the local 0.9.136 virtualenv and a current graphify-out/graph.json.
// PowerShell: $env:RAKITIN_PARITY='1'; npm test -- tests/graph/impact-parity.test.ts
test.skipIf(process.env.RAKITIN_PARITY !== '1')('dampak identik dengan Graphify di snapshot lokal', async () => {
  const python = resolve('.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  const result = spawnSync(python, ['tests/graph/impact_reference.py'], {
    encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 110_000,
  })
  if (result.status !== 0) throw Error('Periksa .venv Graphify 0.9.136 dan graphify-out/graph.json.')
  const { payload, sha, commands, expected } = JSON.parse(result.stdout) as Oracle
  const row = { full_name: 'test/sample', commit_sha: sha, payload_gzip: Buffer.from(payload, 'base64') }
  const db = { query: async () => ({ rows: [row] }) } as unknown as Client
  const data = await readGraph(db, 'sample')
  if (!data || data.impactVersion !== 1) throw Error('Snapshot belum memuat data dampak.')
  const ids = new Set(data.nodes.map(n => n.id))
  expect(Object.keys(commands).length).toBeGreaterThanOrEqual(5)
  let total = 0
  for (const [seed, lines] of Object.entries(commands)) {
    const actual = affected(data, seed).map(hit => {
      const where = hit.location ? hit.file + ':' + hit.location : hit.file
      return '- ' + hit.label + ' [' + hit.relation + '] ' + where
    })
    expect(lines.length).toBeGreaterThan(0)
    expect(JSON.stringify(actual) === JSON.stringify(lines), 'Urutan atau isi hasil CLI berbeda untuk ' + seed).toBe(true)
  }
  expect(ids.size).toBe(Object.keys(expected).length)
  let different = 0
  for (const [seed, records] of Object.entries(expected)) {
    const actual = affected(data, seed).map(h => [h.id, h.depth, h.relation, h.file, h.location])
    if (!ids.has(seed) || JSON.stringify(actual) !== JSON.stringify(records)) different++
    total += records.length
  }
  // Only counts are logged. No snapshots, file paths, or source contents.
  console.log(Object.keys(commands).length, 'CLI,', ids.size, 'node,', total, 'hasil,', different, 'selisih')
  expect(different).toBe(0)
}, 120_000)
