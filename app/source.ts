export function sourceUrl() {
  const { SOURCE_REPO_URL, VERCEL_GIT_REPO_OWNER, VERCEL_GIT_REPO_SLUG } = process.env
  const url = SOURCE_REPO_URL || (VERCEL_GIT_REPO_OWNER && VERCEL_GIT_REPO_SLUG
    ? 'https://github.com/' + VERCEL_GIT_REPO_OWNER + '/' + VERCEL_GIT_REPO_SLUG : '')
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(url) ? url : ''
}
