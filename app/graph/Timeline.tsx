import { useEffect, useRef, useState } from 'react'
import type { GraphHistory } from './history-data'
import type { Changes } from './history-diff'

const date = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
})

export function useTimeline(name: string, demo?: GraphHistory[]) {
  const [snapshot, setSnapshot] = useState<GraphHistory>()
  const [message, setMessage] = useState('Memuat graph…')
  const [pending, setPending] = useState<string>()
  const [tidying, setTidying] = useState(false)
  const active = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  function load(sha?: string, tidy = false) {
    if (demo) {
      setMessage('')
      setSnapshot(demo.find(frame => frame.data.sha === sha) ?? demo.at(-1))
      return
    }
    active.current?.abort()
    clearTimeout(timer.current)
    const controller = new AbortController()
    active.current = controller
    setMessage('')
    setPending(sha)
    setTidying(tidy)
    // Saat slider ditarik, hanya minta snapshot tujuan terakhir.
    timer.current = setTimeout(async () => {
      try {
        const url = '/api/graph/' + encodeURIComponent(name) + '/history' + (sha ? '?sha=' + sha : '')
        const response = await fetch(url, {
          method: tidy ? 'POST' : 'GET', cache: 'no-store', signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 204) return setMessage('Belum ada graph. Hubungkan project ini lewat graph-sync di laptop.')
        if (response.status === 404) {
          setSnapshot(undefined)
          return setMessage('Project atau snapshot nggak ditemukan.')
        }
        if (response.status === 409) return setMessage('Ada commit baru. Muat ulang sebelum merapikan posisi.')
        if (!response.ok) throw Error()
        const result: GraphHistory = await response.json()
        if (!controller.signal.aborted) setSnapshot(result)
      } catch {
        if (!controller.signal.aborted) setMessage('Graph gagal dimuat. Coba lagi.')
      } finally {
        if (!controller.signal.aborted) {
          setPending(undefined)
          setTidying(false)
        }
      }
    }, sha && !tidy ? 130 : 0)
  }

  useEffect(() => {
    load()
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      active.current?.abort()
      clearTimeout(timer.current)
      window.removeEventListener('pageshow', restore)
    }
  }, [name, demo])
  return { demo: !!demo, snapshot, load, message, pending, tidying }
}

export type TimelineState = ReturnType<typeof useTimeline>

function ChangeList({ changes, snapshot }: { changes: Changes, snapshot: GraphHistory }) {
  const [limit, setLimit] = useState(40)
  const previous = snapshot.previous!
  return <div>
    <strong>Dibandingkan dengan {previous.data.sha.slice(0, 7)}</strong>
    <p>Selisih dua snapshot sesuai filter. Commit di antaranya bisa terlewat.</p>
    {[changes.added, changes.removed].map((nodes, i) => {
      const links = i ? changes.minus : changes.plus
      const data = i ? previous.data : snapshot.data
      const labels = new Map(data.nodes.map(n => [n.id, n.label]))
      return <div key={i}>
        <b className={i ? 'removed' : 'added'}>{i ? 'Hilang' : 'Baru'} · {nodes.size} node · {links.length} garis</b>
        {[...nodes.values()].slice(0, limit).map(node =>
          <p key={node.id}>{node.label}<small>{node.source_file}</small></p>)}
        {links.slice(0, limit).map((link, j) =>
          <p key={j}>{labels.get(link.source)} → {labels.get(link.target)}
            <small>{link.relation}{link.confidence === 'INFERRED' && ' · perkiraan'}</small>
          </p>)}
      </div>
    })}
    {Math.max(changes.added.size, changes.removed.size, changes.plus.length, changes.minus.length) > limit &&
      <button onClick={() => setLimit(limit + 40)}>Tampilkan lebih banyak ↓</button>}
  </div>
}

export default function Timeline({ state, changes }: { state: TimelineState, changes?: Changes }) {
  const [expanded, setExpanded] = useState(false)
  const { load, pending, tidying, message } = state
  const { timeline, data, previous } = state.snapshot!
  const index = timeline.findIndex(entry => entry.sha === (pending ?? data.sha))
  const last = timeline.length - 1
  const current = timeline[index]
  const label = date.format(new Date(current.date)) + ' WIB · ' + current.sha.slice(0, 7)
  function jump(i: number) {
    if (!tidying && timeline[i]) load(timeline[i].sha)
  }
  function tidy() {
    if (window.confirm('Atur ulang posisi node terbaru untuk semua perangkat dan seluruh riwayat project ini? Posisi lama yang diganti tidak bisa dipulihkan.'))
      load(data.sha, true)
  }
  return <section className="history" aria-label="Riwayat graph">
    <div className="history-info">
      <div><strong>Riwayat</strong>　{index + 1}/{timeline.length}　{label}</div>
      <div role="status">
        {message || (pending ? tidying ? 'Merapikan posisi…' : 'Memuat snapshot…' :
          changes && previous ? <details key={data.sha} className="delta" onToggle={e => setExpanded(e.currentTarget.open)}>
            <summary>
              <span className="added">+{changes.added.size}</span> <span className="removed">−{changes.removed.size}</span> node
              {'　'}<span className="added">+{changes.plus.length}</span> <span className="removed">−{changes.minus.length}</span> garis ▴
            </summary>
            {expanded && <ChangeList changes={changes} snapshot={state.snapshot!} />}
          </details> : last ? 'Snapshot pertama' : 'Baru satu snapshot')}
      </div>
      {index < last ? <button aria-label="Kembali ke terbaru ↗" onClick={() => jump(last)}><span>Kembali ke </span>terbaru ↗</button> :
        !state.demo && <button disabled={!!pending || !data.nodes.length} onClick={tidy}>Rapikan posisi</button>}
    </div>
    <div className="scrubber">
      <button aria-label="Snapshot sebelumnya" disabled={!index || tidying} onClick={() => jump(index - 1)}>←</button>
      <div className="track">
        {last > 0 && last <= 49 && <div aria-hidden="true" className="ticks">
          {timeline.map(entry => <i key={entry.sha} />)}
        </div>}
        <input type="range" aria-label="Pilih snapshot" aria-valuetext={label}
          min={0} max={last} value={index} disabled={!last || tidying}
          onChange={e => jump(e.currentTarget.valueAsNumber)} />
      </div>
      <button aria-label="Snapshot berikutnya" disabled={index === last || tidying} onClick={() => jump(index + 1)}>→</button>
    </div>
  </section>
}
