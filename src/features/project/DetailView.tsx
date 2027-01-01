import Chart from '../../components/Chart'
import Account from '../home/Account'
import GraphControls, { type GraphStatus } from './GraphControls'
import type { Day } from '../home/types'
import type { ProjectInfo } from './github'
import { detectStack, type StackItem } from './stack'
import Readme from './Readme'
import s from './detail.module.css'

function Metric({ days, metric, name, color }: {
  days: Day[], metric: 'view' | 'clone', name: string, color: string
}) {
  const total = days.reduce((sum, day) => sum + day.values[0], 0)
  return <section className={s.metric}>
    <span className={s.total}>{days.length ? total.toLocaleString('id-ID') : '—'}</span>
    {metric}{days.length > 0 && ' sejak ' + new Date(days[0].date).toLocaleDateString('id-ID',
      { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}
    <Chart days={days} projects={[{ name, color }]} range={0} metric={metric} />
  </section>
}

const pathUrl = (path: string) => path.split('/').map(encodeURIComponent).join('/')

function Technology({ stack, base }: { stack: StackItem[], base: string }) {
  return <section><h2>Teknologi</h2>
    {['Frontend','Backend','Database','Alat'].map(category => {
      const items = stack.filter(item => item.category === category)
      const files = [...new Set(items.map(item => item.file))]
      if (!items.length) return <div className={s.row} key={category}>
        <span>{category}</span><b>Belum terdeteksi</b><small>—</small>
      </div>
      return files.map((file,i) => <div className={s.row} key={category + '/' + file}>
        <span>{i === 0 && category}</span>
        <b>{items.filter(item => item.file === file).map((item,index) =>
          <span key={item.name} title={item.version ?? undefined}>{index ? ', ' : ''}{item.name}</span>)}</b>
        <a href={base ? base + pathUrl(file) : undefined}>{file}{base && ' ↗'}</a>
      </div>)
    })}
  </section>
}

function Folders({ folders, base }: { folders: string[], base: string }) {
  const children = new Map<string, string[]>()
  for (const path of folders) {
    const parent = path.substring(0, path.lastIndexOf('/'))
    const paths = children.get(parent) ?? []
    paths.push(path)
    children.set(parent, paths)
  }
  function list(parent: string, depth: number): React.ReactNode {
    return children.get(parent)?.map(path => {
      const label = path.slice(path.lastIndexOf('/') + 1) + '/'
      const href = base ? base + pathUrl(path) : undefined
      return children.has(path) && depth < 10
        ? <details key={path}><summary>{label}</summary>
          <div>{base && <a href={href}>GitHub ↗</a>}{list(path, depth + 1)}</div></details>
        : <a href={href} key={path}>{label}</a>
    })
  }
  return <section><h2>Struktur folder</h2>
    {folders.length ? <div className={s.tree}>{list('', 0)}</div> : <p>Belum ada folder yang bisa ditampilkan.</p>}
  </section>
}

export default function DetailView({ project, info, owner, source, demo = false, graphStatus, updated }: {
  graphStatus?: GraphStatus
  updated?: string | null
  project: { name: string, fullName: string, color: string, description: string | null, views: Day[], clones: Day[] }
  info?: ProjectInfo
  owner: boolean
  source: string
  demo?: boolean
}) {
  const { name, color, fullName, description, views, clones } = project
  const prefix = demo ? '/demo' : ''
  const url = 'https://github.com/' + fullName
  const blob = url + '/blob/' + info?.sha + '/'
  const commit = info?.committedAt && new Date(info.committedAt)
  return <main className={s.page}>
    <header><a href={prefix || '/'}>←　Kembali ke Home</a>
      {owner || demo ? <nav>
        <a href={prefix + '/graph/' + encodeURIComponent(name)}>Buka graph　↗</a>
        <a href={prefix + '/context/' + encodeURIComponent(name)}>Paket konteks　↗</a>
      </nav> : <Account graphLogin initial="" owner={false} retry={false} />}
    </header>
    <section className={s.identity}>
      <div><h1><i style={{backgroundColor: color}}/>{name}</h1>
        {description && <p>{description}</p>}
        {!demo && <a href={url}>GitHub ↗</a>}
        {owner && graphStatus && <GraphControls name={name} status={graphStatus} updated={updated ?? null} />}
      </div>
      <aside>Commit terakhir<br/>{commit ? <a href={demo ? undefined : url + '/commit/' + info.sha}>
        {commit.toLocaleDateString('id-ID', {day:'numeric', month:'short',year:'numeric',timeZone:'Asia/Jakarta'})}<br/>
        {commit.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})} WIB</a>
        : info && !info.partial ? 'Belum ada' : 'Belum tersedia'}</aside>
    </section>
    <div className={s.grid}>
      <Metric days={views} metric="view" name={name} color={color}/>
      <Metric days={clones} metric="clone" name={name} color={color}/>
    </div>
    {(!info || info.partial) && <p role="status">Sebagian data belum bisa dimuat. <a href={url}>Lihat di GitHub ↗</a></p>}
    {info && <>
      <div className={s.grid}>
        <Technology stack={detectStack(info.manifests,info.languages)} base={demo ? '' : blob}/>
        <Folders folders={info.folders} base={demo ? '' : url + '/tree/' + info.sha + '/'}/>
      </div>
      <section className={s.readme}>
        <h2>README</h2>
        {info.readme ? <Readme text={info.readme} base={blob + pathUrl(info.readmePath)}/>
          : <p>README belum tersedia.</p>}
      </section>
    </>}
    <footer>Rakitin{source && <a href={source}>GitHub ↗</a>}</footer>
  </main>
}
