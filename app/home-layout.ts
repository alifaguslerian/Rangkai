import type { HomeGraph } from './home-types.ts'

type FilePoint = { label: string, project: string, color: string }

// Satu tata letak untuk semua ukuran layar. Spiral awal dan jumlah iterasi
// tetap supaya hasil cache yang dihitung ulang di proses lain tetap sama.
export function layoutHomeGraph(files: FilePoint[], edges: HomeGraph['edges'], owner: boolean): HomeGraph {
  const n = files.length
  const degree = new Uint32Array(n)
  for (const [a, b] of edges) {
    degree[a]++
    degree[b]++
  }
  const points = files.map((_, i) => {
    const angle = i * 2.399963
    const radius = 16 * Math.sqrt(i)
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle), dx: 0, dy: 0 }
  })

  // Repulsi menyebarkan file, tarikan hanya mengikuti relasi asli.
  // Gravitasi menahan gugus terpisah dan file tanpa relasi di tepi peta.
  for (let step = 0; step < 110; step++) {
    const limit = 18 * (1 - step / 110)
    for (let i = 0; i < n; i++) {
      const a = points[i]
      for (let j = 0; j < i; j++) {
        const b = points[j]
        const x = a.x - b.x
        const y = a.y - b.y
        const force = 150 / (x*x + y*y + 1)
        a.dx += x * force
        a.dy += y * force
        b.dx -= x * force
        b.dy -= y * force
      }
    }
    for (const [i, j] of edges) {
      const a = points[i], b = points[j]
      const dx = (a.x - b.x) * .23, dy = (a.y - b.y) * .23
      a.dx -= dx
      a.dy -= dy
      b.dx += dx
      b.dy += dy
    }
    for (const [i, p] of points.entries()) {
      p.dx -= p.x * .13
      p.dy -= p.y * .16
      const scale = 1 / Math.max(1 + degree[i] * .18, Math.hypot(p.dx, p.dy) / limit)
      p.x += p.dx * scale
      p.y += p.dy * scale
      p.dx = p.dy = 0
    }
  }
  function fit(axis: 'x' | 'y', center: number) {
    const values = points.map(p => p[axis])
    const min = Math.min(...values), max = Math.max(...values)
    const scale = Math.min(2.5, (center * 2 - 42) / Math.max(1, max - min))
    return (v: number) => Math.round(center + (v - (min + max) / 2) * scale)
  }
  const x = fit('x', 400), y = fit('y', 310)
  const peak = Math.max(1, ...degree)
  const nodes = points.map((p, i) => {
    const { color, label, project } = files[i]
    const r = (n < 150 ? 3.7 : 2.5) + Math.round(62 * degree[i] / peak) / 10
    // Sisakan ruang untuk pilihan rentang di kanan atas dan catatan di kiri bawah.
    const px = x(p.x), py = y(p.y)
    const right = Math.max(0, px - 400) * Math.min(.69, Math.max(0, (235 - py) / 170))
    const left = Math.max(0, 210 - px) * Math.min(.48, Math.max(0, (py - 350) / 200))
    return { x: Math.round(px - right + left), y: py, r, color, ...(owner ? { label, project } : {}) }
  })
  return { nodes, edges }
}
