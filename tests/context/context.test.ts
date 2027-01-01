import { gzipSync } from 'node:zlib'
import type { Client } from 'pg'
import { expect, test } from 'vitest'
import { readGraph, readSnapshot, type Snapshot } from '../../src/features/graph/data.ts'
import { estimate, makePacket } from '../../src/features/context/packet.ts'

const sha = 'a'.repeat(40)
const sample: Snapshot = {
  repo: 'demo/tool', sha, graph: {}, nodes: [], links: [],
  dependencies: [{ file: 'package.json', name: 'react', version: '^19' }],
  documents: {
    README: '# Tool\nAplikasi untuk membaca catatan. Bisa dipakai offline.\n## Mulai\nJalankan npm run dev',
    STATUS: '# Status\nTahap sekarang A\n## Udah jadi\nCatatan lokal\n## Langkah berikutnya\nTambah pencarian',
    DECISIONS: '## Usulan\n### D-001\nDitunda\n## Disepakati\n| D-002 | Simpan lokal | Privasi |\n### D-003 — Tema\nWarna terang agar mudah dibaca.',
  },
}

test('paket memakai satu commit dengan deskripsi, langkah berikutnya, keputusan dan petunjuk CLI', () => {
  const { text, parts, tokens } = makePacket(sample)
  expect(parts).toHaveLength(6)
  expect(text.match(/^## /gm)).toHaveLength(6)
  expect(text).toContain(sha)
  expect(text).toContain('Bisa dipakai offline.')
  expect(text).toContain('Selanjutnya — Tambah pencarian')
  expect(text).toContain('D-002 — Simpan lokal — Privasi')
  expect(text).toContain('D-003 — Tema — Warna terang')
  expect(text).not.toContain('Ditunda')
  expect(text).toContain('npm run dev')
  expect(text).toContain('react ^19')
  expect(text).toContain('graphify affected "<file atau simbol>"')
  expect(tokens).toBe(estimate(text))
  expect(parts.some(p => p.shortened)).toBe(false)
})

test('ruang bebas dialihkan ke keputusan, semua bagian bertahan saat sumber sangat panjang', () => {
  const DECISIONS = Array.from({ length: 500 }, (_, i) => '| D-' + i + ' | Simpan lokal | Data tetap privat |').join('\n')
  const small = makePacket({ ...sample, documents: { DECISIONS } })
  const full = makePacket({ ...sample, documents: { DECISIONS, STATUS:
    '# Status\n' + '現'.repeat(5000) + '\n## Udah jadi\n' + 'Catatan project yang lama.\n'.repeat(900) +
    '## Langkah berikutnya\nLangkah prioritas' } })
  expect(small.parts[2].lines.length).toBeGreaterThan(full.parts[2].lines.length)
  expect(full.parts[2].lines[0]).toContain('D-499')
  expect(full.text).toContain('Langkah prioritas')
  for (const packet of [small, full]) {
    expect(packet.tokens).toBeLessThanOrEqual(4000)
    expect(packet.tokens).toBeGreaterThan(3700)
    expect(packet.parts.every(p => p.lines.length)).toBe(true)
    expect(packet.parts[2].shortened).toBe(true)
    expect(packet.parts[5]).toEqual(makePacket(sample).parts[5])
  }
})

test('README kosong hanya memakai bagian STATUS yang jelas beserta sumbernya', () => {
  const STATUS = '# Status\nSekarang uji coba\n## Tentang project\nPembaca buku.\n## Cara menjalankan\nnpm run dev'
  const packet = makePacket({ ...sample, documents: { STATUS, README: '' } })
  expect(packet.parts[0].lines).toEqual(['Dari STATUS.md — Pembaca buku.'])
  expect(packet.parts[3].lines[0]).toBe('Dari STATUS.md — npm run dev')
})

test('sumber kosong, skrip dan kredensial tidak menjadi instruksi', () => {
  const result = makePacket({ ...sample, dependencies: [], documents: {
    README: '# Tool\n~~~sh\nnpm run dev\n~~~\nGITHUB_TOKEN=contoh\n![gambar](https://invalid.example/a)\n',
    STATUS: 'postgres://contoh\n<script>bad()</script>',
  } })
  expect(result.text).not.toMatch(/contoh|npm run dev|invalid.example|<script>/)
  expect(result.text).toContain('Belum ada keputusan')
  expect(result.text).toContain('Dependensi belum tersedia')
  expect(result.text).toContain('Belum ada file aplikasi')
})

test('pembaca server dapat dokumen, respons Graph tetap tanpa dokumen atau dependensi', async () => {
  const payload_gzip = gzipSync(JSON.stringify({ ...sample, graph: { schema_version: 1 }, built_at_commit: sha }))
  const db = { query: async () => ({ rows: [{ full_name: sample.repo, commit_sha: sha, payload_gzip }] }) } as unknown as Client
  expect((await readSnapshot(db, 'tool'))?.documents).toEqual(sample.documents)
  const graph = await readGraph(db, 'tool')
  expect(graph).not.toHaveProperty('documents')
  expect(graph).not.toHaveProperty('dependencies')
  expect(await readSnapshot(db, '..')).toBeNull()
})
