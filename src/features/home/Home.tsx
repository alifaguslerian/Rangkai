'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Account from './Account'
import HomeGraph from './HomeGraph'
import Chart, { chartIsWeekly } from '../../components/Chart'
import type { HomeData, Project } from './types'
import s from './Home.module.css'

const number = new Intl.NumberFormat('id-ID')
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const updated = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const ranges = [[14, '14 hari'], [90, '90 hari'], [365, '1 tahun'], [0, 'Semua']] as const

function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !value || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = 0
    function draw(now: number) {
      const t = Math.min(1, Math.max(0, now - start) / 480)
      el!.textContent = number.format(Math.round(value * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); el.textContent = number.format(value) }
  }, [value])
  return <span ref={ref}>{number.format(value)}</span>
}

function Compass({ data }: { data: HomeData }) {
  const { ratio, extreme } = data
  const angle = extreme ? (extreme === 'low' ? -120 : 120) :
    ratio === null ? null : Math.max(-1, Math.min(1, Math.log2(ratio))) * 120
  const label = extreme ? (extreme === 'low' ? 'Paling sepi' : 'Paling ramai') :
    ratio === null ? 'Datanya belum cukup' :
      ratio.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '× dari biasanya'
  return <div className={s.compass}>
    <svg viewBox="-80 -80 160 160" aria-hidden="true" fill="none" stroke="currentColor">
      <circle r="77" strokeWidth="1.7" /><circle r="72.5" strokeWidth=".85" />
      {Array.from({ length: 120 }, (_, i) => <path key={i} transform={'rotate(' + i * 3 + ')'}
        d={i % 10 === 0 ? 'M0 -70V-57' : i % 5 === 0 ? 'M0 -69V-61' : 'M0 -69V-65'}
        strokeWidth={i % 10 ? .8 : 1.45} />)}
      {[0,90,180,270].map(a => <path key={a} transform={'rotate(' + a + ')'}
        d="M0 -56L-2.5 -49L0 -45L2.5 -49Z" fill="currentColor" stroke="none" />)}
      <circle r="35" strokeDasharray="1 4" opacity=".75" />
      <circle r="6" fill="currentColor" /><circle r="2" fill="var(--paper)" />
      {angle !== null && <g className={s.needle} style={{ '--angle': angle + 'deg' } as CSSProperties}>
        <path d="M0 -65L-7 -41L-2 -44L0 57L2 -44L7 -41Z" fill="currentColor" />
      </g>}
    </svg>
    <div>Keramaian traffic<small>{label}</small></div>
  </div>
}

function Projects({ projects, demo }: { projects: Project[], demo: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'views' | 'clones' | 'name'>('views')
  const filtered = projects.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, 'id') : b[sort] - a[sort])
  const href = (p: Project) => (demo ? '/demo' : '') + '/project/' + encodeURIComponent(p.name)
  const language = (p: Project) => [p.language || '—', p.private ? 'privat' : ''].filter(Boolean).join(', ')
  if (!projects.length) return <p className={s.empty}>Belum ada project untuk ditampilkan.</p>
  return <section aria-label="Project">
    <div className={s.top} style={{ '--count': Math.min(5, projects.length) } as CSSProperties}>
      {projects.slice(0,5).map(p => <a key={p.fullName} href={href(p)} title={'Buka detail ' + p.name}>
        <i style={{ backgroundColor: p.color }} />
        <div className={s.identity}><strong>{p.name}</strong><small>{language(p)}</small></div>
        <div className={s.counts}>
          <span>{number.format(p.views)}<small>view</small></span>
          <span>{number.format(p.clones)}<small>clone</small></span>
        </div>
      </a>)}
    </div>
    {projects.length > 5 && <>
      <button className={s.toggle} aria-expanded={expanded} aria-controls="projects"
        onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Tutup daftar project' : 'Lihat semua ' + projects.length + ' project'}
        <span aria-hidden="true">{expanded ? '↑' : '↓'}</span>
      </button>
      <div id="projects" hidden={!expanded} className={s.list}>
        <div className={s.tools}>
          <input type="search" value={query} aria-label="Cari project" placeholder="Cari project" onChange={e => setQuery(e.target.value)} />
          <label>Urutkan
            <select value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
              <option value="views">View terbanyak</option><option value="clones">Clone terbanyak</option><option value="name">Nama A–Z</option>
            </select>
          </label>
        </div>
        {filtered.map(p => <a key={p.fullName} href={href(p)}>
          <i style={{ backgroundColor: p.color }} />
          <strong>{p.name}</strong><span>{language(p)}</span>
          <span>{number.format(p.views)} view</span><span>{number.format(p.clones)} clone</span>
        </a>)}
        {!filtered.length && <p role="status">Project nggak ditemukan.</p>}
      </div>
    </>}
  </section>
}

export default function Home({ data, owner, source, demo = false }: { demo?: boolean, data: HomeData, owner: boolean, source: string }) {
  const [range, setRange] = useState(0)
  const { projects, days, name, login, bio, last, graph, missingGraphs } = data
  const mapped = !!graph?.nodes.length
  const sum = (metric: 'views' | 'clones') => projects.reduce((n, project) => n + project[metric], 0)
  const initial = Array.from((name || login || 'R').trim())[0]?.toLocaleUpperCase('id')
  return <main className={s.page}>
    <header className={s.header}>
      <div className={s.profile}>
        {demo ? <span className={s.avatar} style={{display: 'grid', placeItems: 'center'}}>{initial}</span> :
          <Account initial={initial} owner={owner} retry={data.retry} />}
        <div><h1>{name || login || 'Rakitin'}</h1>{bio && <p>{bio}</p>}</div>
      </div>
      <div className={s.filters}>
        <p>{last ? <>Data terakhir diambil <time dateTime={last}>{updated.format(new Date(last))} WIB</time></> : 'Belum ada penarikan'}</p>
        <div role="group" aria-label="Rentang grafik">
          {ranges.map(([value, text]) => <button key={value} aria-pressed={range === value}
            onClick={() => setRange(value)}>{text}</button>)}
        </div>
      </div>
    </header>
    {data.warning && <p className={s.warning} role="status">{data.warning}</p>}
    <section className={mapped ? s.hero + ' ' + s.mapped : s.hero} aria-label="Statistik sepanjang waktu">
      <div className={s.stats}>
        <div className={s.views}>{days.length ? <Count value={sum('views')} /> : '—'}</div>
        <p>view{days.length ? ' sejak ' + date.format(new Date(days[0].date)) : ''}</p>
        <div className={s.clones}>{last ? <Count value={sum('clones')} /> : '—'}</div>
        <p>clone</p>
      </div>
      {mapped && <HomeGraph graph={graph} owner={owner || demo} demo={demo} />}
      <div className={s.observation}>
        <Compass data={data} />
        <p className={s.note}>Catatan:<br/>{days.length ? <>{data.active} project aktif<br/>minggu ini</> : 'Belum ada data'}</p>
      </div>
    </section>
    {graph?.nodes.some(n => n.color === '#AA9486') &&
      <p className={s.mapInfo}>Coklat: teknologi yang dipakai bareng</p>}
    {owner && !!missingGraphs?.length && <details className={s.mapInfo}>
      <summary>Belum terhubung ke graph ({missingGraphs.length})</summary>
      {missingGraphs.map(project => <a key={project} href={'/project/' + encodeURIComponent(project)}>{project}</a>)}
    </details>}
    <section className={s.chart} aria-label="Grafik view">
      <h2>{chartIsWeekly(days, range) ? 'View per minggu' : 'View per hari'}</h2>
      <Chart key={range} days={days} projects={projects} range={range} />
    </section>
    <Projects projects={projects} demo={demo} />
    <footer className={s.footer}><span>Rakitin</span>{source && <a href={source}>GitHub ↗</a>}</footer>
  </main>
}
