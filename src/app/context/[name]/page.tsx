import { notFound } from 'next/navigation'
import { isOwner, withOwnerDb } from '../../../server/owner'
import { readSnapshot } from '../../../features/graph/data'
import PackageView from '../../../features/context/PackageView'
import Actions from '../../../features/context/Actions'
import s from '../../../features/context/context.module.css'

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

  return <PackageView name={name} snapshot={snapshot} />
}
