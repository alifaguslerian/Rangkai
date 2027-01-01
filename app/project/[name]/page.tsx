import { notFound } from 'next/navigation'
import { isOwner } from '../../owner-server'
import { sourceUrl } from '../../source'
import { getProject } from '../data'
import { fetchProject } from '../github'
import DetailView from '../DetailView'

export const dynamic = 'force-dynamic'

export default async function Detail({ params }: { params: Promise<{ name: string }> }) {
  const owner = await isOwner()
  const project = await getProject((await params).name, owner)
  if (!project) notFound()
  const info = await fetchProject(project.fullName, owner, project.id).catch(() => undefined)
  if (info === null) notFound()
  return <DetailView project={project} info={info} owner={owner} source={sourceUrl()} />
}
