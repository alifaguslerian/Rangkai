import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { isOwner, withOwnerDb } from '../../../server/owner'
import { isLocalGraphHost, localGraphStatus } from '../../../server/local-graph'
import { sourceUrl } from '../../../server/source'
import { getProject } from '../../../features/project/data'
import { fetchProject } from '../../../features/project/github'
import DetailView from '../../../features/project/DetailView'

export const dynamic = 'force-dynamic'

export default async function Detail({ params }: { params: Promise<{ name: string }> }) {
  const owner = await isOwner()
  const project = await getProject((await params).name, owner)
  if (!project) notFound()
  const info = await fetchProject(project.fullName, owner, project.id).catch(() => undefined)
  if (info === null) notFound()
  if (!owner) return <DetailView project={project} info={info} owner={false} source={sourceUrl()} />
  const status = isLocalGraphHost((await headers()).get('host'))
    ? await localGraphStatus(project.fullName) : 'remote'
  const latest = await withOwnerDb(async db => (await db.query<{ received_at: Date }>(
    'SELECT received_at FROM graph_snapshots WHERE github_repo_id=$1 ORDER BY received_at DESC LIMIT 1',
    [project.id])).rows[0])
  const updated = latest && latest.received_at.toLocaleString('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
  }) + ' WIB'
  return <DetailView project={project} info={info} owner source={sourceUrl()} graphStatus={status} updated={updated} />
}
