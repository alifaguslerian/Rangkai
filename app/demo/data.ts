import type { Snapshot } from '../graph/data.ts'
import type { GraphHistory } from '../graph/history-data.ts'
import type { GraphData, GraphNode, GraphLink } from '../graph/types.ts'
import { layout } from '../graph/positions.ts'
import { layoutHomeGraph } from '../home-layout.ts'
import type { HomeData } from '../home-types.ts'

const catalog = [
  ['peta-kota', 'Cari jalur angkutan umum dan halte terdekat di kota.', 'Rute Halte Jalur Armada Jadwal Koridor Transit Tarif'],
  ['kebun-kecil', 'Catat waktu tanam dan jadwal menyiram di kebun rumah.', 'Tanaman Bibit Petak Pupuk Panen Musim Jadwal Lahan'],
  ['dapur-sore', 'Atur menu seminggu dari bahan yang ada di dapur.', 'Resep Menu Bahan Belanja Stok Rasa Porsi Gizi'],
  ['rak-baca', 'Susun koleksi buku dan simpan kutipan favorit.', 'Buku Rak Penulis Kutipan Bab Halaman Genre Ulasan'],
  ['langit-pagi', 'Bandingkan cuaca di beberapa tempat sebelum berangkat.', 'Cuaca Angin Hujan Awan Lokasi Suhu Iklim Musim'],
  ['uang-saku', 'Pantau pengeluaran harian dan target menabung.', 'Saldo Tabungan Catatan Target Dompet Dana Tagihan Biaya'],
]
const colors = ['#7498D6', '#6EBBA9', '#F4A351', '#E98375', '#B079B0', '#AA9486']
const last = '2026-12-28T01:00:00Z'
const dependencies = { react: '19', next: '16', pg: '8', typescript: '6' }
const projects = catalog.map(([name, description, topics], index) => {
  const views = Array.from({ length: 420 }, (_, i) => {
    const date = new Date(Date.parse(last) - (420 - i) * 86400000).toISOString().slice(0, 10)
    const wave = 1 + .44 * Math.sin(i / 8 + index) + .38 * Math.sin(i / 2 + index * 3)
    const launch = (i + index * 11) % 51 < 4 ? 3 : 1
    const count = Math.round((6 - index) * wave * launch * (i >= 413 ? 1.6 : 1))
    return { date, values: [count] }
  })
  const clones = views.map(({ date, values }, i) => ({ date, values: [Math.floor((values[0] + i % 6) / 6)] }))
  return { name, description, topics: topics.split(' '), fullName: 'demo/' + name, views, clones, color: colors[index] }
})

type DemoProject = typeof projects[number]
const modules = ['index', 'schema', 'model', 'query', 'store', 'api', 'filters', 'list', 'card', 'form', 'format', 'cache', 'test']
const file = (topic: string, part: string) => 'src/' + topic.toLowerCase() + '/' + part + '.ts'

function homeGraph() {
  const files = Object.keys(dependencies).map(label => ({ label, project: '', color: colors[5] }))
  const edges: [number, number][] = []
  projects.slice(0, 5).forEach(({ name, color, topics }, p) => {
    const root = files.length
    topics.forEach((topic, group) => {
      const start = files.length
      if (group) edges.push([start, root], [start + 1, start - 2])
      edges.push([start + 7, (p + group) % 4])
      modules.slice(0, 13 - p).forEach((part, i) => {
        files.push({ label: file(topic, part), project: name, color })
        if (i) edges.push([start + i, start + i % Math.min(i, 1 + group % 3)])
        if (i > 3) edges.push([start + i, start + i - 1])
      })
    })
  })
  return layoutHomeGraph(files, edges, true)
}

export function demoHome(): HomeData {
  const total = (series: DemoProject['views']) => series.reduce((n, day) => n + day.values[0], 0)
  const days = projects[0].views.map(({ date }, i) => ({ date, values: projects.map(p => p.views[i].values[0]) }))
  const sum = (rows: typeof days) => rows.flatMap(d => d.values).reduce((a,b) => a + b, 0)
  return {
    name: 'Laras Senja', login: 'demo', bio: 'Bikin alat kecil buat keseharian.',
    projects: projects.map(({ name, fullName, color, views, clones }) => ({
      name, fullName, color, language: 'TypeScript', private: false, views: total(views), clones: total(clones),
    })),
    graph: homeGraph(), days, last, ratio: 4 * sum(days.slice(-7)) / sum(days.slice(-35, -7)),
    active: projects.length, warning: null, retry: false,
  }
}

function history(project: DemoProject): GraphHistory[] {
  const nodes: GraphNode[] = []
  const links: GraphLink[] = []
  const connect = (source: string, target: string, relation = 'calls') =>
    links.push({ source, target, relation, confidence: 'EXTRACTED' })
  const roots: string[] = []
  const actions = ['baca', 'cek', 'ubah', 'urutkan', 'pilih', 'simpan', 'cari', 'hapus', 'muat', 'tampilkan']
  project.topics.forEach((topic, community) => {
    const root = 'buka' + topic
    if (community) connect(root, roots[Math.floor((community - 1) / 2)])
    roots.push(root)
    const add = (id: string, part: string, line: number) =>
      nodes.push({ id, label: id, source_file: file(topic, part), source_location: 'L' + line,
        community, community_name: topic, kind: 'app' })
    add(root, 'index', 8)
    modules.slice(1).forEach((part, i) => {
      const main = part + topic
      add(main, part, 5)
      connect(root, main, 'imports')
      if (i > 1) connect(main, modules[1 + i % 2] + topic)
      actions.slice(0, 2 + (community * 7 + i) % 4).forEach((action, j) => {
        const id = action + topic + part[0].toUpperCase() + part.slice(1)
        add(id, part, 17 + 13 * j)
        connect(main, id)
        if (j === 0 && i > 2) connect(id, modules[i] + topic)
        if (j === 1 && i === 5 && community) connect(id, roots[community - 1])
      })
    })
  })
  Object.keys(dependencies).forEach((id, community) => {
    nodes.push({ id, label: id, community, community_name: project.topics[community],
      kind: 'external', source_file: '', source_location: '' })
    connect(roots[community], id, 'imports')
  })
  nodes.push({ id: 'tsconfig.json', label: 'tsconfig.json', community: 0, community_name: project.topics[0],
    kind: 'config', source_file: 'tsconfig.json', source_location: 'L1' })
  connect(roots[0], 'tsconfig.json', 'uses')

  const timeline = ['2026-12-12', '2026-12-19', '2026-12-27'].map((day, i) => ({
    date: day + 'T03:15:00Z', sha: ['1f30eca', '942b70a', 'da210fc'][i].padEnd(40, '0'),
  }))
  const points = layout(nodes, links)
  const frames = timeline.map(({ sha }, i) => {
    const selected = nodes.filter(n => n.community < 6 + i)
    const ids = new Set(selected.map(n => n.id))
    const data: GraphData = { repo: project.fullName, sha, nodes: selected, impactVersion: 1,
      links: links.filter(edge => ids.has(edge.source) && ids.has(edge.target)) }
    return { data, points: points.filter((_, j) => ids.has(nodes[j].id)) }
  })
  return frames.map((frame, i) => ({ ...frame, timeline, previous: frames[i - 1] }))
}

export function demoProject(name: string) {
  const project = projects.find(p => p.name === name)
  if (!project) return
  const frames = history(project)
  const latest = frames.at(-1)!
  const topic = project.topics.at(-1)!.toLowerCase()
  const documents = {
    README: project.description + '\n\nProject fiktif untuk demo Rakitin.\n\n## Pengembangan\n\nJalankan npm run dev di folder project.',
    STATUS: '## Sekarang\nPencarian ' + topic + ' sudah tersedia.\n## Berikutnya\nTambahkan filter dan uji tampilan di ponsel.',
    DECISIONS: '## D-001\nSimpan data di PostgreSQL supaya semua perangkat membaca data yang sama.',
  }
  const snapshot: Snapshot = { ...latest.data, graph: { impact_version: 1 }, documents,
    dependencies: Object.entries(dependencies).map(([name, version]) => ({ name, version, file: 'package.json' })) }
  const info = {
    sha: snapshot.sha, committedAt: latest.timeline.at(-1)!.date, partial: false,
    folders: ['src', ...project.topics.map(t => 'src/' + t.toLowerCase())],
    manifests: { 'package.json': JSON.stringify({ dependencies }) }, languages: ['TypeScript'],
    readme: documents.README, readmePath: 'README.md',
  }
  return { project, info, snapshot, frames }
}
