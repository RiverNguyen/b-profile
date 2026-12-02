import { randomUUID } from 'node:crypto'

import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/admin/profile'
import { getAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/**
 * Mints a short-lived R2 PUT URL so the browser uploads past Vercel's ~4.5 MB body cap.
 * POST JSON: { kind, contentType, size }
 * → { key, upload: { method, url, headers } }
 */
export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { kind?: string; contentType?: string; size?: number }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'JSON không hợp lệ.' }, { status: 400 })
  }

  const kind = body.kind
  const contentType = (body.contentType ?? '').split(';')[0]?.trim() ?? ''
  const size = Number(body.size)
  const ext =
    kind === 'pdf'
      ? contentType === 'application/pdf'
        ? 'pdf'
        : null
      : kind === 'image'
        ? IMAGE_TYPES[contentType]
        : null
  if (!ext) return Response.json({ error: 'Định dạng tệp không được hỗ trợ.' }, { status: 415 })

  const max = kind === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES
  if (!Number.isFinite(size) || size <= 0 || size > max)
    return Response.json({ error: 'Tệp vượt quá dung lượng cho phép.' }, { status: 413 })

  const key = `${kind}/${randomUUID()}.${ext}`
  const upload = await files.signedUploadUrl(key, {
    expiresIn: 15 * 60,
    contentType,
  })

  return Response.json({ key, upload })
}
