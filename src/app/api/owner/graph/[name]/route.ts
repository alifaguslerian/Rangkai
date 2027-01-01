import { getProject } from '../../../../../features/project/data.ts'
import { isOwner } from '../../../../../server/owner.ts'
import { isLocalGraphHost, runLocalGraph } from '../../../../../server/local-graph.ts'

export const runtime = 'nodejs'

function reply(status: number, message: string) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const host = request.headers.get('host')
  if (!isLocalGraphHost(host)) return reply(404, 'Tidak tersedia.')
  if (request.headers.get('origin') !== new URL(request.url).protocol + '//' + host)
    return reply(403, 'Permintaan ditolak.')
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return reply(415, 'Gunakan JSON.')
  if (!await isOwner()) return reply(401, 'Masuk kembali sebagai pemilik.')
  const body = await request.json().catch(() => null)
  if (!body || Object.keys(body).length !== 1 || !['connect', 'sync'].includes(body.action))
    return reply(400, 'Pilih hubungkan atau perbarui.')
  const project = await getProject((await params).name, true)
  if (!project) return reply(404, 'Project tidak ditemukan.')
  const result = await runLocalGraph(project.fullName, body.action)
  return reply(result.status, result.message)
}
