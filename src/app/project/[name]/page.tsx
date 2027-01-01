import { notFound } from 'next/navigation'
import { isOwner } from '../../../server/owner'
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
  return <DetailView project={project} info={info} owner={owner} source={sourceUrl()} />
}
