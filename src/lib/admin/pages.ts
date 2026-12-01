/**
 * Pre-rendered page images of a PDF, so the public reader loads a few hundred KB per page
 * instead of the whole print-quality PDF. They hang off the PDF's key, not the profile:
 * `pdf/<id>.pdf` → `pages/<id>/1.jpg … N.jpg` + `pages/<id>/manifest.json`.
 * The original PDF stays untouched for "Tải xuống".
 */
export type PageOutlineItem = { title: string; page: number; level: number }
export type PageManifest = {
  v: 1
  count: number
  /** width / height of page 1 */
  ratio: number
  /** PDF metadata title, '' when absent */
  title: string
  outline: PageOutlineItem[]
}

/** Rendered width: sharp at 200% zoom on a laptop, ~0.2–0.8 MB per JPEG. */
export const PAGE_RENDER_WIDTH = 2000
export const PAGE_JPEG_QUALITY = 0.82

const PDF_KEY_RE = /^pdf\/([0-9a-f-]{36})\.pdf$/

/** `pages/<id>/` for a stored PDF key, or null for anything else. */
export function pagesPrefix(pdfKey: string) {
  const id = PDF_KEY_RE.exec(pdfKey)?.[1]
  return id ? `pages/${id}/` : null
}

/** Public URL of one page image; `version` (updatedAt) busts caches when the PDF is replaced. */
export const pageUrl = (profileId: string, page: number, version: Date | string) =>
  `/api/profiles/${profileId}/page/${page}?v=${new Date(version).getTime()}`
