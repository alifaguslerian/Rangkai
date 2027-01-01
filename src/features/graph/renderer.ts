import Sigma from 'sigma'
import { MultiDirectedGraph } from 'graphology'
import { adjacent, type Point, type Scene } from './scene'

// Blend against the paper once. Transparent WebGL edges can otherwise
// wash out to white when composited over the textured background.
const inks = new Map<string, string>()
function ink(color: string, strength: number) {
  const key = color + ':' + strength
  const cached = inks.get(key)
  if (cached) return cached
  const alpha = strength * (color.length === 9 ? parseInt(color.slice(7), 16) / 255 : 1)
  const mixed =
    '#' +
    [245, 239, 227]
      .map((base, i) => {
        const channel = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16)
        return Math.round(base + (channel - base) * alpha)
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  inks.set(key, mixed)
  return mixed
}

export type Tip = Point & { id: string }
export type MapView = {
  update: (scene: Scene, selected: string | null, group: number | null) => void
  zoom: (factor: number) => void
  kill: () => void
}

export function mount(
  el: HTMLElement,
  select: (id: string) => void,
  tip: (value: Tip | null) => void,
  scale: (n: number) => void,
): MapView {
  const graph = new MultiDirectedGraph()
  const media = matchMedia('(max-width:750px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sigma = new Sigma(graph, el, {
    renderLabels: false,
    renderEdgeLabels: false,
    defaultDrawNodeHover: () => {},
    enableCameraRotation: false,
    minCameraRatio: 0.08,
    maxCameraRatio: 2.5,
    stagePadding: 12,
    minEdgeThickness: 0.55,
    antiAliasingFeather: 0.38,
    zoomDuration: reduced.matches ? 0 : 140,
    inertiaDuration: reduced.matches ? 0 : 120,
    allowInvalidContainer: true,
  })
  const camera = sigma.getCamera()
  let current: Scene | undefined,
    chosen: string | null = null,
    section: number | null = null
  let hovered: string | null = null
  const ring = document.createElement('div')
  ring.className = 'nodeRing'
  ring.hidden = true
  el.append(ring)
  const accents = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  accents.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  el.prepend(accents)
  const paths = document.createElement('canvas')
  paths.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  el.insertBefore(paths, ring)
  const context = paths.getContext('2d')
  // Sigma's standard edge program draws solid lines. Paint only the
  // traversed edges here so inferred routes stay dashed during pan and zoom.
  function drawChanges() {
    const changes = current?.changes
    if (!changes || !context) return
    for (const link of changes.minus) {
      const a = sigma.getNodeDisplayData(link.source), b = sigma.getNodeDisplayData(link.target)
      if (!a || !b) continue
      const start = sigma.framedGraphToViewport(a), end = sigma.framedGraphToViewport(b)
      context.strokeStyle = '#b44c3e90'
      context.lineWidth = 1
      context.setLineDash([3, 4])
      context.beginPath()
      context.moveTo(start.x, start.y)
      context.lineTo(end.x, end.y)
      context.stroke()
    }
    for (const nodes of [changes.added, changes.removed]) {
      const removed = nodes === changes.removed
      context.strokeStyle = removed ? '#ae4e40' : '#318064'
      context.lineWidth = 1.4
      context.setLineDash(removed ? [3, 2] : [])
      for (const id of nodes.keys()) {
        const node = sigma.getNodeDisplayData(id)
        if (!node) continue
        const point = sigma.framedGraphToViewport(node)
        context.beginPath()
        context.arc(point.x, point.y, sigma.scaleSize(node.size) + 2.7, 0, Math.PI * 2)
        context.stroke()
      }
    }
  }
  function drawImpact() {
    const hits = current?.hits
    if (!context || paths.hidden) return
    const ratio = window.devicePixelRatio || 1
    const width = Math.round(el.clientWidth * ratio),
      height = Math.round(el.clientHeight * ratio)
    if (paths.width !== width || paths.height !== height) {
      paths.width = width
      paths.height = height
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, el.clientWidth, el.clientHeight)
    if (!hits) return drawChanges()
    for (const hit of hits) {
      const a = sigma.getNodeDisplayData(hit.id),
        b = sigma.getNodeDisplayData(hit.edge.target)
      if (!a || !b) continue
      const from = sigma.framedGraphToViewport(a),
        to = sigma.framedGraphToViewport(b)
      const distance = Math.hypot(to.x - from.x, to.y - from.y)
      const start = sigma.scaleSize(a.size) + 1,
        end = sigma.scaleSize(b.size) + 1
      if (distance <= start + end) continue
      const dx = (to.x - from.x) / distance,
        dy = (to.y - from.y) / distance
      context.beginPath()
      context.strokeStyle = a.color
      context.lineWidth = hit.depth === 1 ? 1.9 : 1.35
      context.setLineDash(hit.inferred ? [5, 4] : [])
      context.moveTo(from.x + dx * start, from.y + dy * start)
      context.lineTo(to.x - dx * end, to.y - dy * end)
      context.stroke()
    }
  }
  sigma.on('afterRender', drawImpact)
  function mark() {
    const id = hovered ?? chosen
    const node = id && sigma.getNodeDisplayData(id)
    ring.hidden = !node
    if (!node) return
    const p = sigma.framedGraphToViewport(node)
    ring.style.left = p.x + 'px'
    ring.style.top = p.y + 'px'
    ring.style.width = 2 * (sigma.scaleSize(node.size) + 5) + 'px'
  }
  sigma.on('afterRender', mark)
  function hover(id: string | null) {
    if (id === hovered) return
    hovered = id
    accents.replaceChildren()
    mark()
    el.style.cursor = id ? 'pointer' : 'grab'
    if (!id) return tip(null)
    const node = sigma.getNodeDisplayData(id)
    if (node) {
      const { x, y } = sigma.framedGraphToViewport(node)
      if (!current?.hits)
        graph.forEachNeighbor(id, (other) => {
          const neighbor = sigma.getNodeDisplayData(other)
          if (!neighbor) return
          const p = sigma.framedGraphToViewport(neighbor)
          const line = document.createElementNS(accents.namespaceURI, 'line')
          for (const [key, value] of Object.entries({
            x1: x,
            y1: y,
            x2: p.x,
            y2: p.y,
            stroke: node.color,
            'stroke-width': 1.4,
          })) {
            line.setAttribute(key, String(value))
          }
          accents.append(line)
        })
      const pad = Math.min(120, el.clientWidth / 2)
      tip({ id, x: Math.max(pad, Math.min(el.clientWidth - pad, x)), y })
    }
  }
  camera.on('updated', (state) => {
    hover(null)
    scale(Math.round(100 / state.ratio))
  })

  // A few extra screen pixels make tiny nodes reachable without painting larger dots.
  function nearby(point: Point, tolerance: number) {
    if (!current) return null
    const coord = sigma.viewportToGraph(point)
    const units = Math.abs(sigma.viewportToGraph({ ...point, x: point.x + tolerance }).x - coord.x)
    let best = units * units,
      hit: string | null = null
    graph.forEachNode((key, p) => {
      const dist = (p.x - coord.x) ** 2 + (p.y - coord.y) ** 2
      if (dist < best) {
        best = dist
        hit = key
      }
    })
    return hit
  }
  function pointer(e: PointerEvent) {
    if (e.pointerType === 'touch' || e.buttons) return hover(null)
    const bounds = el.getBoundingClientRect()
    hover(nearby({ x: e.clientX - bounds.left, y: e.clientY - bounds.top }, 10))
  }
  const leave = () => hover(null)
  el.addEventListener('pointermove', pointer)
  el.addEventListener('pointerleave', leave)
  sigma.on('clickNode', ({ node }) => { if (current?.nodes.has(node)) select(node) })
  sigma.on('clickStage', ({ event }) => {
    const hit = nearby(event, 12)
    if (hit && current?.nodes.has(hit)) select(hit)
  })

  function update(scene: Scene, selected: string | null, group: number | null) {
    const keepCamera = current && current.sha !== scene.sha
    const changes = !selected && group === null ? scene.changes : undefined
    current = scene
    paths.hidden = !scene.hits?.length && !changes
    chosen = selected
    section = group
    hover(null)
    graph.clear()
    const mobile = media.matches
    const width = mobile ? 640 : 1360,
      height = mobile ? 1360 : 640
    const base = ({ x, y }: Point) => (mobile ? { x: y, y: x } : { x, y: 640 - y })
    const main = selected ? scene.nodes.get(selected) : undefined
    const steps = new Map(scene.hits?.map((h) => [h.id, h.depth]))
    const focus = main
      ? scene.hits
        ? new Set([main.id, ...scene.hits.flatMap((h) => [h.id, h.edge.target])])
        : adjacent(scene, main.id).focus
      : null
    const active = (id: string) =>
      focus ? focus.has(id) : group === null || scene.nodes.get(id)?.community === group
    const center = main ? base(main) : { x: width / 2, y: height / 2 }
    const orbit = new Map<string, Point>()
    if (main && focus) {
      const angle = (id: string) => {
        const p = base(scene.nodes.get(id)!)
        return Math.atan2(p.y - center.y, p.x - center.x)
      }
      const others = [...focus].filter((i) => i !== main.id).sort((a, b) => angle(a) - angle(b))
      const rings = scene.hits
        ? [0, 1, 2].map((depth) => others.filter((id) => (steps.get(id) ?? 0) === depth))
        : [others]
      rings.forEach((ring, depth) =>
        ring.forEach((id, i) => {
          const radius = scene.hits ? [0.31, 0.74, 1.36][depth] : 1
          const t = (2 * Math.PI * i) / ring.length + 0.84 * Math.PI + depth * 0.79
          orbit.set(id, {
            x: center.x + Math.cos(t) * (mobile ? 142 : 230) * radius,
            y: center.y + Math.sin(t) * (mobile ? 190 : 150) * radius,
          })
        }),
      )
    } else if (group !== null) {
      const points = [...scene.nodes.values()].filter((n) => n.community === group).map(base)
      if (points.length) {
        center.x = points.reduce((s, p) => s + p.x, 0) / points.length
        center.y = points.reduce((s, p) => s + p.y, 0) / points.length
      }
    }
    const factor = Math.max(0.56, Math.min(1.25, el.clientWidth / width, el.clientHeight / height))
    for (const n of scene.nodes.values()) {
      graph.addNode(n.id, {
        ...(orbit.get(n.id) ?? base(n)),
        size: Math.max(1.6, n.size * factor + (main === n ? 2 : 0)),
        color: steps.has(n.id)
          ? steps.get(n.id) === 1
            ? '#7498D6'
            : '#F4A351'
          : ink(n.color, active(n.id) ? 1 : 0.16),
      })
    }
    changes?.removed.forEach(n => {
      graph.addNode(n.id, { ...base(n), size: Math.max(1.6, n.size * factor), color: ink('#ba5848', .34) })
    })
    const addedEdges = new Set(changes?.plus)
    for (const l of scene.links) {
      const n = scene.nodes.get(l.source)!
      if (scene.hits && steps.has(l.source) && focus?.has(l.target)) continue
      const strong = !scene.hits && !!focus && (l.source === selected || l.target === selected)
      const alpha = strong
        ? 1
        : focus || !active(l.source) || !active(l.target)
          ? 0.12
          : n.community === scene.nodes.get(l.target)?.community
            ? 0.6
            : 0.47
      graph.addDirectedEdge(l.source, l.target, {
        color: addedEdges.has(l) ? '#509879' : ink(n.color, alpha), size: strong ? 2 : 1.35,
      })
    }
    sigma.setCustomBBox({ x: [0, width], y: [0, height] })
    sigma.refresh()
    if (!keepCamera) camera.setState({
      x: 0.5 + (center.x - width / 2) / 1360,
      y: 0.5 + (center.y - height / 2) / 1360 - (mobile && main ? 0.18 : 0),
      ratio: main ? (mobile ? 0.96 : 0.76) : group !== null ? 0.54 : 1,
    })
    scale(Math.round(100 / camera.ratio))
  }
  function rotate() {
    if (current) update(current, chosen, section)
  }
  media.addEventListener('change', rotate)
  return {
    update,
    zoom(factor) {
      const ratio = factor === 1 ? 1 : camera.ratio / factor
      const target = factor === 1 ? { x: 0.5, y: 0.5, ratio } : { ratio }
      if (reduced.matches) camera.setState(target)
      else void camera.animate(target, { duration: 160 })
    },
    kill() {
      paths.remove()
      accents.remove()
      ring.remove()
      el.removeEventListener('pointermove', pointer)
      el.removeEventListener('pointerleave', leave)
      media.removeEventListener('change', rotate)
      sigma.kill()
    },
  }
}
