import { notFound } from 'next/navigation'
import { isOwner } from '../../../server/owner'
import Explorer from '../../../features/graph/Explorer'

export const dynamic = 'force-dynamic'

export default async function GraphPage({ params }: { params: Promise<{ name: string }> }) {
  if (!(await isOwner())) notFound()
  const { name } = await params
  if (!/^[\w.-]{1,100}$/.test(name) || name === '.' || name === '..') notFound()
  return <Explorer name={name} />
}
