import type { Snapshot } from '../graph/data'
import { makePacket } from './packet'
import Actions from './Actions'
import s from './context.module.css'

export default function PackageView({ snapshot, name, demo = false }: {
  snapshot: Snapshot, name: string, demo?: boolean
}) {
  const { text, tokens, parts } = makePacket(snapshot)
  const shortened = parts.filter(p => p.shortened)
  const number = (i: number) => String(i + 1).padStart(2, '0')
  return <main className={s.page}>
    <a href={(demo ? '/demo' : '') + '/project/' + encodeURIComponent(name)}>←　Kembali ke {name}</a>
    <header>
      <div>
        <h1>Paket konteks</h1>
        <p>{snapshot.repo}　·　<code title={snapshot.sha}>{snapshot.sha.slice(0, 7)}</code></p>
      </div>
      <div className={s.export}>
        <Actions text={text} file={name + '-' + snapshot.sha.slice(0, 7) + '.md'} />
        <p>Perkiraan {tokens.toLocaleString('id-ID')} / 4.000 token</p>
      </div>
    </header>
    {shortened.length > 0 && <p className={s.notice}>Diringkas agar muat dalam paket — {shortened.map(p => p.title).join(', ')}.</p>}
    <div className={s.preview}>
      <nav aria-label="Isi paket">
        {parts.map(({title}, i) => <a key={title} href={'#bagian-' + i}><span>{number(i)}</span>{title}</a>)}
      </nav>
      <article aria-label="Pratinjau paket">
        {parts.map(({title, lines}, i) => <section id={'bagian-' + i} key={title}>
          <h2><span>{number(i)}</span>{title}</h2>
          <ul>{lines.map((line, j) => <li key={j}>{line}</li>)}</ul>
        </section>)}
      </article>
    </div>
  </main>
}
