import { OBJECT_KEY_RE } from '@/lib/admin/schemas'
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/admin/profile'
import { db } from '@/lib/server/db'
import { getAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'
import { invalidateStorageUsage } from '@/lib/server/storage-usage'

/**
 * After the browser PUTs to R2, register the object in the library.
 * POST JSON: { key, name?, pages?, w?, h?, folder? }
 */
export async function POST(req: Request) {
  const user = await getAdmin()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let body: {
    key?: string
    name?: string
    pages?: number
    w?: number
    h?: number
    folder?: string
  }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'JSON không hợp lệ.' }, { status: 400 })
  }

  const key = body.key ?? ''
  if (!OBJECT_KEY_RE.test(key)) return Response.json({ error: 'Khóa tệp không hợp lệ.' }, { status: 400 })

  const kind = key.startsWith('pdf/') ? 'pdf' : key.startsWith('image/') ? 'image' : null
  if (!kind) return Response.json({ error: 'Khóa tệp không hợp lệ.' }, { status: 400 })

  let info
  try {
    info = await files.head(key)
  } catch {
    return Response.json({ error: 'Chưa tìm thấy tệp trên storage. Thử tải lại.' }, { status: 404 })
  }

  const max = kind === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES
  if (!info.size || info.size > max)
    return Response.json({ error: 'Tệp vượt quá dung lượng cho phép.' }, { status: 413 })

  const mime =
    info.contentType?.split(';')[0]?.trim() ||
    (kind === 'pdf' ? 'application/pdf' : 'image/jpeg')
  if (kind === 'pdf' && mime !== 'application/pdf')
    return Response.json({ error: 'Tệp không phải PDF hợp lệ.' }, { status: 415 })
  if (kind === 'image' && !/^image\/(jpeg|png|webp)$/.test(mime))
    return Response.json({ error: 'Định dạng ảnh không được hỗ trợ.' }, { status: 415 })

  const int = (n: unknown) =>
    typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 100_000 ? n : null

  const folderId = body.folder
  const asset = await db.asset.create({
    data: {
      key,
      name: (body.name ?? '').trim().slice(0, 255) || key.split('/')[1]!,
      kind,
      mime,
      size: info.size,
      pageCount: kind === 'pdf' ? int(body.pages) : null,
      width: kind === 'image' ? int(body.w) : null,
      height: kind === 'image' ? int(body.h) : null,
      folderId:
        folderId && (await db.folder.findUnique({ where: { id: folderId }, select: { id: true } }))
          ? folderId
          : null,
      uploadedByName: user.name || user.email,
    },
    select: { id: true },
  })

  invalidateStorageUsage()
  return Response.json({ key, size: info.size, assetId: asset.id })
}
