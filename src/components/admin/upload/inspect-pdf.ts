'use client'

import { flattenOutline, pageHeading } from '@/components/flipbook/use-pdf'
import {
  PAGE_JPEG_QUALITY,
  PAGE_RENDER_WIDTH,
  type PageManifest,
  type PageOutlineItem,
} from '@/lib/admin/pages'

export type PdfInfo = {
  pageCount: number
  title: string
  cover: Blob | null
  /** every page as a JPEG for the public reader (see lib/admin/pages.ts) */
  pages: Blob[]
  ratio: number
  outline: PageOutlineItem[]
}

export class PdfPasswordError extends Error {}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))

/**
 * Reads a PDF in the browser: page count, metadata title, page 1 as a JPEG cover, and every page
 * rendered once as a JPEG so viewers never have to download the print-quality PDF.
 */
export async function inspectPdf(
  file: File,
  onPage?: (done: number, total: number) => void,
): Promise<PdfInfo> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()

  let doc
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  } catch (error) {
    if ((error as Error)?.name === 'PasswordException') throw new PdfPasswordError()
    throw error
  }
  try {
    const [{ info }, bookmarks] = await Promise.all([doc.getMetadata(), flattenOutline(doc)])
    const title = (info as { Title?: string }).Title?.trim() ?? ''

    let cover: Blob | null = null
    let ratio = 1 / Math.SQRT2
    const pages: Blob[] = []
    const headings: PageOutlineItem[] = []
    const canvas = document.createElement('canvas')
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const base = page.getViewport({ scale: 1 })
      if (i === 1) ratio = base.width / base.height
      const viewport = page.getViewport({ scale: PAGE_RENDER_WIDTH / base.width })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      await page.render({ canvas, viewport }).promise
      const jpeg = await toJpeg(canvas, PAGE_JPEG_QUALITY)
      if (!jpeg) throw new Error('Trình duyệt không xuất được ảnh trang.')
      pages.push(jpeg)
      // the 2000 px page 1 doubles as the cover (list thumbnail, Open Graph image)
      if (i === 1) cover = jpeg
      if (bookmarks.length === 0) {
        const heading = await pageHeading(page).catch(() => '')
        if (heading && heading !== headings.at(-1)?.title)
          headings.push({ title: heading, page: i - 1, level: 1 })
      }
      page.cleanup()
      onPage?.(i, doc.numPages)
    }
    return {
      pageCount: doc.numPages,
      title,
      cover,
      pages,
      ratio,
      outline: bookmarks.length ? bookmarks : headings,
    }
  } finally {
    void doc.loadingTask.destroy()
  }
}

/** Stores the rendered pages next to an uploaded PDF, manifest last (its presence = complete). */
export async function uploadPages(
  pdfKey: string,
  info: PdfInfo,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
) {
  const send = async (name: string, body: Blob, type: string) => {
    const qs = new URLSearchParams({ pdf: pdfKey, name })
    const res = await fetch(`/api/admin/pages?${qs}`, {
      method: 'POST',
      headers: { 'Content-Type': type },
      body,
      signal,
    })
    if (!res.ok) throw new Error(`Không lưu được ảnh trang (${res.status}).`)
  }
  let done = 0
  // 3 at a time: fast without flooding the connection
  const queue = info.pages.map((blob, i) => [i + 1, blob] as const)
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await send(`${next[0]}.jpg`, next[1], 'image/jpeg')
        onProgress?.(++done, info.pages.length)
      }
    }),
  )
  const manifest: PageManifest = {
    v: 1,
    count: info.pageCount,
    ratio: info.ratio,
    title: info.title,
    outline: info.outline,
  }
  await send('manifest.json', new Blob([JSON.stringify(manifest)]), 'application/json')
}

type SignResponse = {
  key: string
  upload: { method: 'PUT'; url: string; headers?: Record<string, string> }
  error?: string
}

type CompleteResponse = {
  key: string
  size: number
  assetId: string
  error?: string
}

/** Direct-to-R2 upload (bypasses Vercel 4.5 MB body limit). XHR for progress. */
export function uploadObject(
  body: Blob,
  kind: 'pdf' | 'image',
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
  /** library metadata: file name, pages (PDF), w/h (image), folder id */
  meta: Record<string, string | number | undefined> = {},
): Promise<{ key: string; size: number; assetId: string }> {
  return (async () => {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

    const contentType =
      body.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg')

    const signRes = await fetch('/api/admin/upload/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, contentType, size: body.size }),
      signal,
    })
    const signed = (await signRes.json().catch(() => ({}))) as SignResponse
    if (!signRes.ok) throw new Error(signed.error || `Không lấy được URL tải lên (${signRes.status}).`)
    if (!signed.key || signed.upload?.method !== 'PUT' || !signed.upload.url)
      throw new Error('Phản hồi ký tải lên không hợp lệ.')

    await putToR2(signed.upload.url, body, contentType, signed.upload.headers, onProgress, signal)

    const completeBody: Record<string, string | number> = { key: signed.key }
    for (const [k, v] of Object.entries(meta)) if (v !== undefined && v !== '') completeBody[k] = v

    const completeRes = await fetch('/api/admin/upload/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(completeBody),
      signal,
    })
    const done = (await completeRes.json().catch(() => ({}))) as CompleteResponse
    if (!completeRes.ok) throw new Error(done.error || `Tải lên thất bại (${completeRes.status}).`)
    return { key: done.key, size: done.size, assetId: done.assetId }
  })()
}

function putToR2(
  url: string,
  body: Blob,
  contentType: string,
  extraHeaders: Record<string, string> | undefined,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', contentType)
    for (const [k, v] of Object.entries(extraHeaders ?? {})) {
      if (k.toLowerCase() === 'content-type') continue
      xhr.setRequestHeader(k, v)
    }
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`Tải lên storage thất bại (${xhr.status}).`))
    }
    xhr.onerror = () =>
      reject(
        new Error(
          'Không tải được lên storage (CORS hoặc mất kết nối). Kiểm tra CORS bucket R2.',
        ),
      )
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal?.addEventListener('abort', () => xhr.abort())
    xhr.send(body)
  })
}

/** Page-1 cover of a PDF, stored as `bia-<pdf name>.jpg` in the library. */
export const uploadCover = (cover: Blob, pdfName: string, signal?: AbortSignal) =>
  uploadObject(cover, 'image', undefined, signal, {
    name: `bia-${pdfName.replace(/\.pdf$/i, '')}.jpg`,
  })
