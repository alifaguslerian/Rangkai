import { notFound } from 'next/navigation'
import DetailView from '../../../project/DetailView'
import Explorer from '../../../graph/Explorer'
import PackageView from '../../../context/PackageView'
import { demoProject } from '../../data'

export default async function DemoPage({ params }: { params: Promise<{ view: string, name: string }> }) {
  const { view, name } = await params
  const data = demoProject(name)
  if (!data) notFound()
  switch (view) {
    case 'project': return <DetailView project={data.project} info={data.info} owner={false} source="" demo />
    case 'graph': return <Explorer name={name} demo={data.frames} />
    case 'context': return <PackageView name={name} snapshot={data.snapshot} demo />
    default: notFound()
  }
}
