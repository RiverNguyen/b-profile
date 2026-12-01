import { db } from '@/lib/server/db'
import { assetCacheControl, canReadProfile } from '@/lib/server/profile-access'
import { files } from '@/lib/server/storage'

const ASSETS = { pdf: 'pdfKey', cover: 'coverKey', logo: 'logoKey' } as const

/** Streams a profile's PDF / cover / logo out of the private bucket, same-origin (CSP, pdf.js). */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; asset: string }> },
) {
  const { id, asset } = await params
  if (!(asset in ASSETS)) return new Response('Not found', { status: 404 })

  const profile = await db.profile.findUnique({ where: { id } })
  const key = profile?.[ASSETS[asset as keyof typeof ASSETS]]
  if (!profile || !key) return new Response('Not found', { status: 404 })

  const access = await canReadProfile(profile)
  // locked and hidden look the same from outside
  if (!access.ok) return new Response('Not found', { status: 404 })

  const url = new URL(req.url)
  const download = url.searchParams.has('download')
  if (download && asset === 'pdf' && !profile.allowDownload && !access.admin)
    return new Response('Forbidden', { status: 403 })

  const file = await files.download(key)
  const headers = new Headers({
    'Content-Type': file.type || (asset === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
    'Content-Length': String(file.size),
    'Cache-Control': assetCacheControl(profile, url),
    'X-Content-Type-Options': 'nosniff',
  })
  if (asset === 'pdf') {
    const name = encodeURIComponent(profile.pdfName)
    headers.set(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${name}`,
    )
  }
  return new Response(file.stream(), { headers })
}
