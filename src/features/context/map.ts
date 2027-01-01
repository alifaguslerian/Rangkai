import type { GraphLink, GraphNode } from '../graph/types.ts'

type File = {
  path: string
  groups: Map<number, number>
  symbols: Set<string>
  degree: number
  example?: { score: number, text: string }
  incoming?: { path: string, inferred: boolean }
}

const verbs = new Map([
  ['calls', 'memanggil'], ['imports', 'mengimpor'], ['imports_from', 'mengimpor dari'],
  ['dynamic_import', 'mengimpor'], ['references', 'merujuk ke'], ['uses', 'memakai'],
  ['requires', 'memerlukan'], ['re_exports', 'mengekspor ulang dari'],
  ['inherits', 'mewarisi dari'], ['extends', 'mewarisi dari'], ['implements', 'mengimplementasikan'],
])

// Nama bagian dari Graphify bisa diambil dari file tes. Gunakan file aplikasi
// paling terhubung sebagai penanda bagian, tanpa menyalin label bagian mentah.
export function projectMap(nodes: GraphNode[], links: GraphLink[]): string[] {
  const files = new Map<string, File>()
  const byId = new Map<string, File>()
  for (const node of nodes) {
    if (node.kind !== 'app' || !node.source_file) continue
    const path = node.source_file.replaceAll('\\', '/')
    if (!/^[\p{L}\p{N}_.@/()[\] $+-]{1,150}$/u.test(path) || path.includes('](')) continue
    const file: File = files.get(path) ?? { path, groups: new Map(), symbols: new Set(), degree: 0 }
    files.set(path, file)
    byId.set(node.id, file)
    if (node.community >= 0) file.groups.set(node.community, (file.groups.get(node.community) ?? 0) + 1)
    if (file.symbols.size < 2 && node.label !== node.id && /^[\p{L}_$][\p{L}\p{N}_$]{0,47}(\(\))?$/u.test(node.label))
      file.symbols.add(node.label)
  }

  for (const link of links) {
    const a = byId.get(link.source), b = byId.get(link.target)
    if (!a || !b || a === b) continue
    a.degree++
    b.degree++
    const verb = verbs.get(link.relation) ?? 'terhubung ke'
    const inferred = link.confidence === 'INFERRED'
    if (!b.incoming || (b.incoming.inferred && !inferred)) b.incoming = { path: a.path, inferred }
    const score = (inferred ? 0 : 4) + (link.relation === 'calls' ? 2 : verbs.has(link.relation) ? 1 : 0)
    if (!a.example || score > a.example.score)
      a.example = { score, text: verb + ' ' + b.path + (inferred ? ' (perkiraan)' : '') }
  }

  // Satu file hanya muncul di kelompok dengan simbol terbanyak.
  const parts = new Map<number | string, { main: File, size: number, degree: number }>()
  for (const file of files.values()) {
    let key: number | string = file.path
    let most = 0
    for (const [group, count] of file.groups) {
      if (count > most) { key = group; most = count }
    }
    const part = parts.get(key) ?? { main: file, size: 0, degree: 0 }
    part.size++
    part.degree += file.degree
    if (file.degree > part.main.degree || (file.degree === part.main.degree && file.example && !part.main.example))
      part.main = file
    parts.set(key, part)
  }
  return [...parts.values()]
    .sort((a, b) => b.degree - a.degree || b.size - a.size || a.main.path.localeCompare(b.main.path, 'en'))
    .slice(0, 64)
    .map(({ main, size }) => {
      const symbols = main.symbols.size ? ' · ' + [...main.symbols].join(', ') : ''
      const from = main.incoming
      const example = main.example?.text ??
        (from ? 'relasi dari ' + from.path + (from.inferred ? ' (perkiraan)' : '') : '')
      return main.path + symbols + (example ? ' · ' + example : '') + (size > 1 ? ' · ' + size + ' file di bagian ini' : '')
    })
}
