import { runCollection } from '../../../../server/collector/schedule.ts'
import { encode, exportStats } from '../../../../server/database/backup.ts'
import { isOwner, login, logout, withOwnerDb } from '../../../../server/owner.ts'

export const runtime = 'nodejs'
export const maxDuration = 300

const headers = { 'Cache-Control': 'private, no-store' }
function reply(status: number, message: string) {
  return Response.json({ message }, { status, headers })
}

function sameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return false
  const url = new URL(request.url)
  const host = request.headers.get('host') ?? url.host
  const protocol = process.env.VERCEL ? 'https:' : url.protocol
  return origin === protocol + '//' + host
}

async function signIn(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    return reply(415, 'Gunakan format JSON.')
  if (Number(request.headers.get('content-length')) > 4096) return reply(413, 'Permintaan terlalu panjang.')
  const body = await request.json().catch(() => null)
  if (typeof body?.password !== 'string' || !body.password || body.password.length > 256)
    return reply(400, 'Periksa kata sandi.')
  const result = await login(body.password)
  if (result === 'unavailable') return reply(503, process.env.NODE_ENV === 'development'
    ? 'Di terminal Rakitin, jalankan npm run password. Setelah itu mulai ulang npm run dev.'
    : 'Login pemilik belum dikonfigurasi.')
  if (result === 'limited') return reply(429, 'Terlalu banyak percobaan. Coba lagi dalam 5 menit.')
  if (result !== 'ok') return reply(401, 'Kata sandi salah.')
  return reply(200, 'Berhasil masuk.')
}

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request)) return reply(403, 'Permintaan ditolak.')
  try {
    const { action } = await context.params
    if (action === 'login') return await signIn(request)
    if (action === 'logout') {
      await logout()
      return reply(200, 'Berhasil keluar.')
    }
    if (!await isOwner()) return reply(401, 'Silakan masuk kembali.')
    if (action === 'backup') {
      const archive = await withOwnerDb(exportStats)
      const bytes = await encode(archive)
      const file = 'rakitin-' + archive.createdAt.replace(/[:.]/g, '-') + '.json.gz'
      return new Response(new Uint8Array(bytes), { headers: {
        ...headers, 'Content-Type': 'application/gzip',
        'Content-Disposition': 'attachment; filename="' + file + '"',
      } })
    }
    if (action === 'collect' || action === 'retry') {
      const result = await runCollection(action === 'retry' ? 'owner-open' : 'manual')
      if (result.status === 'running') return reply(409, 'Penarikan sedang berjalan.')
      if (result.status === 'fresh') return reply(200, 'Data masih baru.')
      if (result.failed) return reply(502, 'Sebagian data gagal ditarik. Periksa izin token GitHub.')
      return reply(200, 'Data berhasil diperbarui.')
    }
    return reply(404, 'Tidak ditemukan.')
  } catch {
    return reply(503, 'Layanan pemilik belum tersedia. Periksa konfigurasi server.')
  }
}
