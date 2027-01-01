import { sourceUrl } from '../server/source'
import Home from '../features/home/Home'
import { getHomeData } from '../features/home/data'
import { isOwner } from '../server/owner'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const owner = await isOwner()
  const data = await getHomeData(owner)
  return <Home data={data} owner={owner} source={sourceUrl()} />
}
