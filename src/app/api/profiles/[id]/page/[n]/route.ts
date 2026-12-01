import { pagesPrefix } from '@/lib/admin/pages'
import { db } from '@/lib/server/db'
import { assetCacheControl, canReadProfile } from '@/lib/server/profile-access'
import { files } from '@/lib/server/storage'

/** One pre-rendered page image of a profile's PDF: /api/profiles/<id>/page/3?v=… */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; n: string }> },
) {
  const { id, n } = await params
  if (!/^[1-9]\d{0,3}$/.test(n)) return new Response('Not found', { status: 404 })

  const profile = await db.profile.findUnique({
    where: { id },
    select: { id: true, status: true, passwordHash: true, pdfKey: true },
  })
  const prefix = profile && pagesPrefix(profile.pdfKey)
  if (!profile || !prefix) return new Response('Not found', { status: 404 })
  // locked and hidden look the same from outside
  if (!(await canReadProfile(profile)).ok) return new Response('Not found', { status: 404 })

  try {
    const file = await files.download(`${prefix}${n}.jpg`)
    return new Response(file.stream(), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Length': String(file.size),
        'Cache-Control': assetCacheControl(profile, new URL(req.url)),
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
