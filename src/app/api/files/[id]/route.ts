import { db } from '@/lib/server/db'
import { getAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'

/** Thư viện file: stream any library object to an admin (preview, "Tải về" with ?download). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdmin())) return new Response('Unauthorized', { status: 401 })
  const asset = await db.asset.findUnique({ where: { id: (await params).id } })
  if (!asset) return new Response('Not found', { status: 404 })

  const file = await files.download(asset.key)
  const download = new URL(req.url).searchParams.has('download')
  return new Response(file.stream(), {
    headers: {
      'Content-Type': asset.mime,
      'Content-Length': String(file.size),
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(asset.name)}`,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
