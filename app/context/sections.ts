import type { Snapshot } from '../graph/data.ts'

// Dokumen berasal dari repo, bukan HTML tepercaya. Ambil teks saja.
const sensitive = /-----BEGIN .*PRIVATE KEY|github_pat_|gh[pousr]_|sk-[\w-]{16,}|(?:postgres(?:ql)?|mysql|mongodb):\/\/|(?:secret|token|password|api[_-]?key)\s*[:=]\s*\S+|bearer\s+\S+|^\s*(?:export )?[A-Z_]+\s*=/i

export function plain(line: string) {
  if (sensitive.test(line)) return ''
  return line.replace(/!?\[([^\]\n]{0,300})\]\([^)\n]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '').replace(/<[^<>\n]{0,300}>/g, '')
    .replace(/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/^\s*[-*+]\s+/, '').replace(/\*\*|\x60/g, '').trim()
}

function lines(text = '') {
  let fence = ''
  return text.split(/\r?\n/).filter(line => {
    const marker = line.trimStart().match(/^(\x60{3,}|~{3,})/)?.[1]
    if (marker && !fence) fence = marker
    else if (marker?.startsWith(fence)) fence = ''
    else return !fence && !/^(?: {4}|\t)/.test(line)
    return false
  }).map(plain).filter(Boolean)
}

function section(text: string | undefined, heading: RegExp) {
  const body = lines(text)
  const start = body.findIndex(line => heading.test(line))
  if (start < 0) return []
  const end = body.findIndex((line, i) => i > start && line.startsWith('#'))
  return body.slice(start + 1, end < 0 ? undefined : end)
}

export function overview({ README, STATUS }: Snapshot['documents']) {
  const body = lines(README)
  const intro: string[] = []
  for (const line of body) {
    if (/^#/.test(line) && intro.length) break
    if (/^[#|!>\[]|^[-=]+$/.test(line) || line.length < 8) continue
    intro.push(line)
    if (intro.length === 3) break
  }
  if (!intro.length) {
    const about = section(STATUS, /^#+ (tentang project|tentang proyek|about)$/i)
    if (about.length) intro.push('Dari STATUS.md — ' + about[0])
  }
  return intro.join(' ').split(/(?<=[.!?])\s+/).slice(0, 3)
}

export function progress(status?: string) {
  const current: string[] = [], next: string[] = [], done: string[] = []
  let group: string[] | undefined = current
  for (const line of lines(status)) {
    if (/^#/.test(line)) {
      if (/berikut|selanjut|next|todo|rencana/i.test(line)) group = next
      else if (/selesai|udah jadi|progres|done|completed/i.test(line)) group = done
      else if (/sekarang|terkini|current|status/i.test(line)) group = current
      else group = undefined
    } else if (!/^(\||di-update|terakhir diubah)/i.test(line)) group?.push(line)
  }
  // Satu catatan terbaru per tahap cukup. Abaikan rincian pengujian lama.
  const stages = done.filter(line => /^Tahap [0-9]/i.test(line))
  return [...current.slice(0, 1), ...next.map(line => 'Selanjutnya — ' + line),
    ...current.slice(1), ...(stages.length ? stages : done)]
}

export function decisions(text?: string) {
  const items = new Map<string, string>()
  let skipLevel = 0, id = '', title = ''
  for (const line of lines(text)) {
    if (/^#/.test(line)) {
      const heading = line.replace(/^#+\s*/, '')
      const level = line.indexOf(' ')
      if (skipLevel && level > skipLevel) continue
      skipLevel = /usulan|belum dibahas|tentatif|proposal|template|format keputusan|ditolak|pending|draft/i.test(heading) ? level : 0
      id = heading.match(/^D-\d+/i)?.[0] ?? ''
      title = heading
      continue
    }
    if (skipLevel || /diganti oleh|superseded|belum disetujui/i.test(line)) continue
    if (line.startsWith('|')) {
      const [key, choice, reason] = line.slice(1).split('|').map(s => s.trim())
      if (choice && /^D-\d+$/i.test(key)) items.set(key, [key, choice, reason].filter(Boolean).join(' — '))
    } else if (id) {
      items.set(id, (items.get(id) ?? title + ' —') + ' ' + line)
    } else if (!/^(tambah di bawah|catatan di atas|alternatif yang ditolak)/i.test(line)) {
      items.set(String(items.size), line)
    }
  }
  return [...items.values()].reverse()
}

export function stack(snapshot: Snapshot) {
  const groups = new Map<string, string[]>()
  for (const { name, file, version } of snapshot.dependencies) {
    if (!groups.has(file)) groups.set(file, [])
    groups.get(file)!.push([name, version].filter(Boolean).join(' '))
  }
  const result: string[] = []
  for (const [file, packages] of groups) {
    for (let i = 0; i < packages.length; i += 6)
      result.push(file + ' — ' + packages.slice(i, i + 6).join(', '))
  }
  const how = section(snapshot.documents.STATUS, /^#+ (cara menjalankan|cara jalanin)$/i)
  const commands = lines(snapshot.documents.README).flatMap(line =>
    line.match(/\b(?:(?:npm|pnpm|yarn|bun) (?:run )?(?:dev|start|serve)|go run \.|python3? (?:manage\.py runserver|[\w./-]+\.py)|flutter run)(?=\s|$|[.,)])/g) ?? [])
  const run = commands.length ? 'Dari README — ' + [...new Set(commands)].join(', ')
    : how.length ? 'Dari STATUS.md — ' + how[0]
    : groups.has('package.json') ? 'Perintah belum tercatat. Cek daftar skrip dengan npm run di folder project.'
    : 'Cara menjalankan belum tercatat di snapshot.'
  return [run, ...(result.length ? result : ['Dependensi belum tersedia di snapshot.'])]
}
