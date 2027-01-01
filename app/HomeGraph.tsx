import { memo, useState, type KeyboardEvent } from 'react'
import type { HomeGraph } from './home-types'
import s from './Home.module.css'

function Lines({ graph }: { graph: HomeGraph }) {
  // Gabung kurva per warna supaya jumlah elemen SVG tetap kecil.
  const paths = new Map<string, string[]>()
  for (const [i, j] of graph.edges) {
    const a = graph.nodes[i], b = graph.nodes[j]
    const color = a.color === '#AA9486' ? b.color : a.color
    const x = Math.round((a.x + b.x) / 2 + (a.y - b.y) * .085)
    const y = Math.round((a.y + b.y) / 2 + (b.x - a.x) * .085)
    if (!paths.has(color)) paths.set(color, [])
    paths.get(color)!.push(`M${a.x} ${a.y}Q${x} ${y} ${b.x} ${b.y}`)
  }
  return Array.from(paths, ([color, segments]) =>
    <path key={color} stroke={color} fill="none" strokeWidth=".95" opacity=".56" d={segments.join('')} />)
}

function MapView({ graph, owner, demo }: { demo?: boolean, graph: HomeGraph, owner: boolean }) {
  const first = graph.nodes.findIndex(node => !!node.project)
  const [tip, setTip] = useState<{ text: string, x: number, y: number, below: boolean } | null>(null)
  function show(el: Element, text: string) {
    const box = el.getBoundingClientRect()
    const parent = el.closest('svg')!.parentElement!.getBoundingClientRect()
    const x = Math.max(128, Math.min(parent.width - 128, box.x + box.width / 2 - parent.x))
    setTip({ text, x, y: box.y - parent.y, below: box.y < 88 })
  }
  function move(event: KeyboardEvent<Element>, i: number) {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!delta) return
    event.preventDefault()
    const links = event.currentTarget.closest('svg')!.querySelectorAll('a')
    links[(i + delta + links.length) % links.length].focus()
  }
  return <div className={s.graph}>
    <svg viewBox="0 0 800 620" aria-hidden={!owner} aria-label={owner ? 'Graph project. Pakai tombol panah untuk berpindah file.' : undefined}>
      <Lines graph={graph} />
      {graph.nodes.map(({ x, y, r, color, label, project }, i) => {
        const dot = <circle key={i} cx={x} cy={y} r={r} fill={color} />
        if (!owner || !project) return dot
        const text = project + ' · ' + label
        return <a key={i} href={(demo ? '/demo' : '') + '/graph/' + encodeURIComponent(project)} aria-label={text}
          tabIndex={i === first ? 0 : -1} onKeyDown={e => move(e, i - first)}
          onFocus={e => show(e.currentTarget, text)} onBlur={() => setTip(null)}
          onMouseEnter={e => show(e.currentTarget, text)} onMouseLeave={() => setTip(null)}>
          <circle cx={x} cy={y} r={Math.max(9, r + 3)} fill="transparent" />
          {dot}
        </a>
      })}
    </svg>
    {tip && <span className={s.graphTip} style={{ left: tip.x, top: tip.y,
      transform: tip.below ? 'translate(-50%, 28px)' : undefined }}>{tip.text}</span>}
  </div>
}

export default memo(MapView)
