import type { Snapshot } from '../graph/data.ts'
import { projectMap } from './map.ts'
import { decisions, overview, plain, progress, stack } from './sections.ts'

const limit = 4000

// Perkiraan lokal. Nama file, tanda baca dan angka sering terpecah menjadi banyak token.
export function estimate(text: string) {
  const pieces = text.match(/[a-zA-Z]+|\d{1,3}|[^ \t]/gu) ?? []
  return pieces.reduce((sum, part) => sum + Math.ceil(Buffer.byteLength(part) / 4), 0)
}

export function makePacket(data: Snapshot) {
  const { STATUS, DECISIONS } = data.documents
  const sources = [
    { title: 'Tentang project', lines: overview(data.documents), empty: 'Deskripsi belum tersedia di README.md.' },
    { title: 'Progres dan langkah berikutnya', lines: progress(STATUS), empty: 'Progres belum tersedia di STATUS.md.' },
    { title: 'Keputusan yang dikunci', lines: decisions(DECISIONS), empty: 'Belum ada keputusan yang terbaca di DECISIONS.md.' },
    { title: 'Stack dan cara menjalankan', lines: stack(data), empty: 'Stack belum tersedia.' },
    { title: 'Peta bagian utama', lines: projectMap(data.nodes, data.links), empty: 'Belum ada file aplikasi di graph.' },
    { title: 'Cek dampak perubahan', lines: [
      'Di folder project, pastikan graph dan checkout sesuai dengan commit paket ini.',
      'Jalankan graphify affected "<file atau simbol>" dengan Graphify 0.9.136. Gunakan hasilnya untuk memeriksa dampak dua langkah.',
    ], empty: '' },
  ]
  const header = '# Paket konteks — ' + data.repo + '\n\nCommit ' + data.sha
  const parts = sources.map(({ title }) => ({ title, lines: [] as string[], shortened: false }))
  const markdown = () => [header, ...parts.map(part =>
    '## ' + part.title + '\n\n' + part.lines.map(line => '- ' + line).join('\n'))].join('\n\n') + '\n'

  // Sisakan ruang untuk satu butir per bagian dan instruksi lengkap.
  // Bagikan sisanya per putaran supaya bagian pendek melepas jatahnya.
  const queues = sources.map(({ lines, empty }, i) => {
    const safe = i === 5 ? lines : lines.map(plain).filter(Boolean)
    if (!safe.length) safe.push(empty)
    return safe.map(line => {
      if (estimate(line) <= 330) return line
      parts[i].shortened = true
      return Array.from(line).slice(0, 150).join('') + '…'
    })
  })
  let remaining = limit - estimate(markdown())
  const cursor = queues.map(() => 0)
  function take(i: number) {
    const line = queues[i][cursor[i]]
    if (!line) return
    const cost = estimate('- ' + line + '\n')
    if (cost > remaining) {
      parts[i].shortened = true
      cursor[i] = queues[i].length
      return
    }
    remaining -= cost
    parts[i].lines.push(line)
    cursor[i]++
  }
  take(5)
  take(5)
  while (queues.some((q, i) => cursor[i] < q.length)) {
    for (const i of [1, 2, 4, 3, 0, 1, 2, 4, 1, 2]) take(i)
  }
  const text = markdown()
  return { text, tokens: estimate(text), parts }
}
