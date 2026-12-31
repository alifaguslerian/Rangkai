import { notFound } from 'next/navigation'
import { isOwner, withOwnerDb } from '../../owner-server'
import { readSnapshot } from '../../graph/data'
import { makePacket } from '../packet'
import Actions from '../Actions'
import s from '../context.module.css'

export const dynamic = 'force-dynamic'

export default async function ContextPage({ params }: { params: Promise<{ name: string }> }) {
  if (!await isOwner()) notFound()
  const { name } = await params
  const snapshot = await withOwnerDb(db => readSnapshot(db, name)).catch(() => false as const)
  if (snapshot === null) notFound()
  const back = <a href={'/project/' + encodeURIComponent(name)}>←　Kembali ke {name}</a>
  if (!snapshot) return <main className={s.page}>
    {back}
    <h1>Paket konteks</h1>
    {snapshot === false ? <p>Snapshot belum bisa dibaca. Coba lagi nanti.</p> : <>
      <p>Belum ada snapshot. Setelah menyiapkan graph-sync, jalankan perintah ini di folder project lewat PowerShell.</p>
      <pre>&amp; $python $sync connect</pre>
      <Actions text="& $python $sync connect" />
    </>}
  </main>

  const { text, tokens, parts } = makePacket(snapshot)
  const shortened = parts.filter(p => p.shortened)
  const number = (i: number) => String(i + 1).padStart(2, '0')
  return <main className={s.page}>
    {back}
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
