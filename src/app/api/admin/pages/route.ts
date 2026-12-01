import { pagesPrefix } from '@/lib/admin/pages'
import { getAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'
import { invalidateStorageUsage } from '@/lib/server/storage-usage'

const MAX_PAGE_BYTES = 8 * 1024 ** 2
const MAX_MANIFEST_BYTES = 256 * 1024
const NAME_RE = /^([1-9]\d{0,3})\.jpg$|^manifest\.json$/

/**
 * Stores one pre-rendered page (or the manifest) of an uploaded PDF, rendered in the admin's browser.
 * POST /api/admin/pages?pdf=pdf/<id>.pdf&name=3.jpg   (image/jpeg)
 * POST /api/admin/pages?pdf=pdf/<id>.pdf&name=manifest.json   (application/json, last)
 */
export async function POST(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const url = new URL(req.url)
  const prefix = pagesPrefix(url.searchParams.get('pdf') ?? '')
  const name = url.searchParams.get('name') ?? ''
  if (!prefix || !NAME_RE.test(name))
    return Response.json({ error: 'Tham số không hợp lệ.' }, { status: 400 })

  const manifest = name === 'manifest.json'
  const type = manifest ? 'application/json' : 'image/jpeg'
  if (req.headers.get('content-type')?.split(';')[0]?.trim() !== type)
    return Response.json({ error: 'Định dạng không hợp lệ.' }, { status: 415 })

  const body = new Uint8Array(await req.arrayBuffer())
  if (!body.byteLength || body.byteLength > (manifest ? MAX_MANIFEST_BYTES : MAX_PAGE_BYTES))
    return Response.json({ error: 'Kích thước không hợp lệ.' }, { status: 413 })
  if (manifest) {
    try {
      const m = JSON.parse(new TextDecoder().decode(body))
      if (m?.v !== 1 || !Number.isInteger(m.count) || m.count < 1) throw new Error()
    } catch {
      return Response.json({ error: 'Manifest không hợp lệ.' }, { status: 400 })
    }
  } else if (body[0] !== 0xff || body[1] !== 0xd8) {
    return Response.json({ error: 'Không phải ảnh JPEG.' }, { status: 415 })
  }

  await files.upload(`${prefix}${name}`, body, { contentType: type })
  invalidateStorageUsage()
  return Response.json({ ok: true })
}
