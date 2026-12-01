import { randomUUID } from 'node:crypto'

import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/admin/profile'
import { db } from '@/lib/server/db'
import { getAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'
import { invalidateStorageUsage } from '@/lib/server/storage-usage'

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/**
 * Raw-body upload into the private bucket; the browser shows progress via XHR.
 * POST /api/admin/upload?kind=pdf|image&name=&pages=&w=&h=&folder=  (Content-Type: application/pdf | image/*)
 * Display metadata in the query comes from the browser (pdf.js / <img>): shown only, never trusted.
 * → { key, size }. The key is then saved on a profile by a Server Action.
 */
export async function POST(req: Request) {
  const user = await getAdmin()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const url = new URL(req.url)
  const kind = url.searchParams.get('kind')
  const type = req.headers.get('content-type')?.split(';')[0]?.trim() ?? ''
  const ext =
    kind === 'pdf'
      ? type === 'application/pdf'
        ? 'pdf'
        : null
      : kind === 'image'
        ? IMAGE_TYPES[type]
        : null
  if (!ext) return Response.json({ error: 'Định dạng tệp không được hỗ trợ.' }, { status: 415 })

  const max = kind === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES
  if (Number(req.headers.get('content-length') ?? 0) > max)
    return Response.json({ error: 'Tệp vượt quá dung lượng cho phép.' }, { status: 413 })

  // shortcut: buffers the whole body (≤ 200 MB) in memory; stream or presign multipart if uploads grow
  const body = new Uint8Array(await req.arrayBuffer())
  if (body.byteLength === 0 || body.byteLength > max)
    return Response.json({ error: 'Tệp rỗng hoặc vượt quá dung lượng cho phép.' }, { status: 413 })
  if (kind === 'pdf' && new TextDecoder().decode(body.subarray(0, 5)) !== '%PDF-')
    return Response.json({ error: 'Tệp không phải PDF hợp lệ.' }, { status: 415 })

  const key = `${kind}/${randomUUID()}.${ext}`
  await files.upload(key, body, { contentType: type })
  invalidateStorageUsage()

  const int = (k: string) => {
    const n = Number(url.searchParams.get(k))
    return Number.isInteger(n) && n > 0 && n < 100_000 ? n : null
  }
  const folderId = url.searchParams.get('folder')
  const asset = await db.asset.create({
    data: {
      key,
      name: (url.searchParams.get('name') ?? '').trim().slice(0, 255) || key.split('/')[1]!,
      kind: kind === 'pdf' ? 'pdf' : 'image',
      mime: type,
      size: body.byteLength,
      pageCount: kind === 'pdf' ? int('pages') : null,
      width: kind === 'image' ? int('w') : null,
      height: kind === 'image' ? int('h') : null,
      folderId:
        folderId && (await db.folder.findUnique({ where: { id: folderId }, select: { id: true } }))
          ? folderId
          : null,
      uploadedByName: user.name || user.email,
    },
    select: { id: true },
  })
  return Response.json({ key, size: body.byteLength, assetId: asset.id })
}
