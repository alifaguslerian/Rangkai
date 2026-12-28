import Home from './Home'
import { getHomeData } from './home-data'
import { isOwner } from './owner-server'

export const dynamic = 'force-dynamic'

function sourceUrl() {
  const { SOURCE_REPO_URL, VERCEL_GIT_REPO_OWNER, VERCEL_GIT_REPO_SLUG } = process.env
  const url = SOURCE_REPO_URL || (VERCEL_GIT_REPO_OWNER && VERCEL_GIT_REPO_SLUG
    ? 'https://github.com/' + VERCEL_GIT_REPO_OWNER + '/' + VERCEL_GIT_REPO_SLUG : '')
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(url) ? url : ''
}

export default async function Page() {
  const owner = await isOwner()
  const data = await getHomeData(owner)
  return <Home data={data} owner={owner} source={sourceUrl()} />
}
