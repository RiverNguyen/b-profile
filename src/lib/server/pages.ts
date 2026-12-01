import 'server-only'

import { type PageManifest, pagesPrefix } from '@/lib/admin/pages'
import { files } from '@/lib/server/storage'

/** The page images of a stored PDF, or null when none were made (the reader then uses the PDF). */
export async function getPageManifest(pdfKey: string): Promise<PageManifest | null> {
  const prefix = pagesPrefix(pdfKey)
  if (!prefix) return null
  try {
    const m = JSON.parse(
      await (await files.download(`${prefix}manifest.json`)).text(),
    ) as PageManifest
    return m.v === 1 && m.count > 0 ? m : null
  } catch {
    return null
  }
}

/** Removes a PDF's page images (called when the PDF itself is deleted). */
export async function deletePages(pdfKey: string) {
  const prefix = pagesPrefix(pdfKey)
  if (!prefix) return
  let cursor: string | undefined
  do {
    const page = await files.list({ prefix, cursor })
    await Promise.allSettled(page.items.map((item) => files.delete(item.key)))
    cursor = page.cursor ?? undefined
  } while (cursor)
}
