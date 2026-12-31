'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { adjacent, makeScene, type Group, type Point, type Scene } from './scene'
import { affected } from './impact'
import ImpactPanel from './ImpactPanel'
import type { GraphData, GraphNode } from './types'
import type { MapView, Tip } from './renderer'
import './explorer.css'

function Back({ name }: { name: string }) {
  return (
    <a className="back" href={'/project/' + encodeURIComponent(name)}>
      <b>←</b>Kembali ke detail project
    </a>
  )
}

export default function Explorer({ name }: { name: string }) {
  const [snapshot, setSnapshot] = useState<{ data: GraphData; points: Point[] }>()
  const [message, setMessage] = useState('Memuat graph…')
  useEffect(() => {
    const request = new AbortController()
    let worker: Worker | undefined
    const failure = () => {
      if (!request.signal.aborted) setMessage('Graph gagal dimuat. Coba muat ulang halaman.')
    }
    async function load() {
      const res = await fetch('/api/graph/' + encodeURIComponent(name), {
        cache: 'no-store',
        signal: request.signal,
      })
      if (res.status === 204)
        return setMessage('Belum ada graph. Hubungkan project ini lewat graph-sync di laptop.')
      if (res.status === 404) return setMessage('Project nggak ditemukan.')
      if (!res.ok) return failure()
      const data: GraphData = await res.json()
      if (request.signal.aborted) return
      if (!data.nodes.length) return setMessage('Snapshot ini belum punya node.')
      worker = new Worker(new URL('./layout.worker.ts', import.meta.url))
      worker.onerror = failure
      worker.onmessage = ({ data: points }: MessageEvent<Point[]>) => {
        setSnapshot({ data, points })
        worker?.terminate()
      }
      worker.postMessage(data)
    }
    void load().catch(failure)
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      request.abort()
      worker?.terminate()
      window.removeEventListener('pageshow', restore)
    }
  }, [name])
  return (
    <div className="graphPage">
      {snapshot ? (
        <Workspace {...snapshot} name={name} />
      ) : (
        <>
          <header>
            <Back name={name} />
          </header>
          <main className="message" role="status">
            {message}
          </main>
        </>
      )}
    </div>
  )
}

function Location({ node }: { node: GraphNode }) {
  return (
    <small>
      {node.source_file || 'Library'}
      {node.source_location && ' · ' + node.source_location}
    </small>
  )
}

function Tag({ group }: { group: Group }) {
  return (
    <span>
      <i style={{ backgroundColor: group.color }} />
      {group.name}
    </span>
  )
}

function Workspace({ data, points, name }: { data: GraphData; points: Point[]; name: string }) {
  const storage = 'graph-names:' + data.repo.toLowerCase()
  const [aliases, setAliases] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storage) || '{}') ?? {}
    } catch {
      return {}
    }
  })
  const [boxes, setBoxes] = useState(false)
  const [config, setConfig] = useState(false)
  const [external, setExternal] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [section, setSection] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [scale, setScale] = useState(100)
  const [view, setView] = useState<MapView>()
  const [impact, setImpact] = useState(false)
  const hits = useMemo(
    () => (impact && selected && data.impactVersion === 1 ? affected(data, selected) : undefined),
    [data, impact, selected],
  )
  const scene = useMemo(
    () => makeScene(data, points, aliases, config, external, hits),
    [data, points, aliases, config, external, hits],
  )
  const node = selected ? scene.nodes.get(selected) : null
  const group = section !== null && scene.groups.has(section) ? section : null
  const matches = query.trim()
    ? [...scene.nodes.values()]
        .filter((n) =>
          [n.label, n.source_file, scene.groups.get(n.community)?.name]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
        )
        .slice(0, 30)
    : []
  const open = useCallback((id: string | null = null, part: number | null = null) => {
    setImpact(false)
    setSelected(id)
    setSection(part)
    setBoxes(false)
    setQuery('')
  }, [])
  const selectNode = useCallback(
    (id: string) => {
      const kind = data.nodes.find((n) => n.id === id)?.kind
      if (kind === 'config') setConfig(true)
      if (kind === 'external') setExternal(true)
      open(id)
    },
    [data, open],
  )
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') open()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open])
  function rename(part: Group) {
    const next = window.prompt('Nama bagian', part.name)?.trim()
    if (!next) return
    const changed = { ...aliases, [part.key]: next }
    setAliases(changed)
    try {
      localStorage.setItem(storage, JSON.stringify(changed))
    } catch {
      window.alert('Nama bagian hanya berlaku sampai halaman dimuat ulang.')
    }
  }
  function item(id: string) {
    const n = scene.nodes.get(id)!
    return (
      <button key={id} className="item" onClick={() => selectNode(id)}>
        {n.label}
        <Location node={n} />
      </button>
    )
  }
  const related = node ? adjacent(scene, node.id) : null
  const path = node?.source_file.split('/').map(encodeURIComponent).join('/')
  return (
    <>
      <header>
        <div>
          <Back name={name} />
          <div className="title">
            <h1>{name}</h1>
            <span>
              {scene.nodes.size} node · {scene.links.length} garis
            </span>
          </div>
        </div>
        <nav>
          <button aria-pressed={!boxes} onClick={() => open()}>
            Semua node
          </button>
          <button
            aria-pressed={boxes}
            onClick={() => {
              open()
              setBoxes(true)
            }}
          >
            Per bagian
          </button>
        </nav>
        <div
          className="search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setQuery('')
          }}
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="8" cy="8" r="6.2" />
            <path d="M13 13L19 19" />
          </svg>
          <input
            type="search"
            placeholder="Cari file, fungsi, atau bagian"
            aria-label="Cari file, fungsi, atau bagian"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length) selectNode(matches[0].id)
            }}
          />
          {query.trim() && (
            <div id="results">{matches.length ? matches.map((n) => item(n.id)) : 'Tidak ada hasil.'}</div>
          )}
        </div>
      </header>
      <main>
        {!scene.nodes.size ? (
          <p className="message">Aktifkan konfigurasi atau library untuk melihat node.</p>
        ) : boxes ? (
          <div id="parts">
            {[...scene.groups].map(([id, part]) => (
              <div key={id} className="box">
                <button onClick={() => open(null, id)}>
                  <Tag group={part} />
                  <small>{part.size} node</small>
                </button>
                <button
                  className="edit"
                  aria-label={'Ganti nama bagian ' + part.name}
                  onClick={() => rename(part)}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  >
                    <path d="M2 14l1-4 9-9 3 3-9 9zM10 3l3 3" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <Canvas
            scene={scene}
            selected={node?.id ?? null}
            section={group}
            select={selectNode}
            scale={setScale}
            ready={setView}
          />
        )}
        {node && related && !boxes && (
          <aside key={node.id + String(impact)}>
            <div className="row">
              <Tag group={scene.groups.get(node.community)!} />
              <button className="close" aria-label="Tutup" onClick={() => open()}>
                ×
              </button>
            </div>
            <h2>{node.label}</h2>
            <Location node={node} />
            {path && (
              <a
                href={
                  'https://github.com/' +
                  data.repo +
                  '/blob/' +
                  data.sha +
                  '/' +
                  path +
                  '#' +
                  encodeURIComponent(node.source_location)
                }
                target="_blank"
                rel="noreferrer"
              >
                Lihat di GitHub ↗
              </a>
            )}
            {hits ? (
              <ImpactPanel
                data={data}
                seed={node}
                hits={hits}
                back={() => setImpact(false)}
                select={selectNode}
              />
            ) : (
              <>
                {data.impactVersion === 1 ? (
                  <button className="impact-open" onClick={() => setImpact(true)}>
                    Kalau ini diubah? <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <p className="legacy">
                    Snapshot lama belum menyimpan semua lokasi pemanggilan. Dampak tersedia setelah graph-sync
                    terbaru mengirim commit baru.
                  </p>
                )}
                <h3>
                  Dipakai oleh <span>{related.incoming.length}</span>
                </h3>
                {related.incoming.map(item)}
                <h3>
                  Memakai <span>{related.outgoing.length}</span>
                </h3>
                {related.outgoing.map(item)}
              </>
            )}
          </aside>
        )}
      </main>
      <footer>
        <div className="filters">
          <label>
            <input
              type="checkbox"
              checked={config}
              onChange={(e) => {
                setConfig(e.target.checked)
                if (node?.kind === 'config') setSelected(null)
              }}
            />
            Konfigurasi
          </label>
          <label>
            <input
              type="checkbox"
              checked={external}
              onChange={(e) => {
                setExternal(e.target.checked)
                if (node?.kind === 'external') setSelected(null)
              }}
            />
            Library
          </label>
        </div>
        <span>
          Commit {data.sha.slice(0, 7)}　·　{scene.groups.size} bagian
        </span>
        <div className="zoom" style={{ visibility: boxes || !view ? 'hidden' : 'visible' }}>
          <button aria-label="Perkecil" onClick={() => view?.zoom(0.8)}>
            −
          </button>
          <output>{scale}%</output>
          <button aria-label="Perbesar" onClick={() => view?.zoom(1.25)}>
            +
          </button>
          <button
            aria-label="Pas di layar"
            onClick={() => {
              open()
              view?.zoom(1)
            }}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 6V1H6M12 1H17V6M17 12V17H12M6 17H1V12" />
            </svg>
          </button>
        </div>
      </footer>
    </>
  )
}

function Canvas({
  scene,
  selected,
  section,
  select,
  scale,
  ready,
}: {
  scene: Scene
  selected: string | null
  section: number | null
  select: (id: string) => void
  scale: (n: number) => void
  ready: (view?: MapView) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<MapView>()
  const [error, setError] = useState(false)
  const [tip, setTip] = useState<Tip | null>(null)
  useEffect(() => {
    let disposed = false,
      renderer: MapView | undefined
    import('./renderer')
      .then(({ mount }) => {
        if (!disposed && el.current) {
          renderer = mount(el.current, select, setTip, scale)
          setView(renderer)
          ready(renderer)
        }
      })
      .catch(() => {
        if (!disposed) setError(true)
      })
    return () => {
      disposed = true
      renderer?.kill()
      ready(undefined)
    }
  }, [select, scale, ready])
  useEffect(() => {
    view?.update(scene, selected, section)
  }, [view, scene, selected, section])
  const n = tip && scene.nodes.get(tip.id)
  if (error) return <p className="message">Graph gagal dibuka. Pastikan WebGL aktif di browser.</p>
  return (
    <div className="stage">
      <div id="scene" ref={el} role="group" aria-label="Peta hubungan kode" />
      {tip && n && (
        <div
          id="tip"
          role="tooltip"
          style={{ left: tip.x, top: tip.y, transform: tip.y < 90 ? 'translate(-50%,14px)' : undefined }}
        >
          {n.label}
          <small>
            <Tag group={scene.groups.get(n.community)!} />
          </small>
        </div>
      )}
    </div>
  )
}
