import { sourceUrl } from './source'
import Home from './Home'
import { getHomeData } from './home-data'
import { isOwner } from './owner-server'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const owner = await isOwner()
  const data = await getHomeData(owner)
  return <Home data={data} owner={owner} source={sourceUrl()} />
}
