/* eslint-disable no-console -- CLI script: progress goes to stdout */
// Backfill: renders the page images (pages/<id>/N.jpg + manifest.json) for stored PDFs that have
// none, the same output the admin browser makes on upload (src/components/admin/upload/inspect-pdf.ts).
//   pnpm pages:generate            only PDFs without a manifest
//   pnpm pages:generate --force    re-render every PDF
// Needs R2_* and DATABASE_URL in .env.local. Rendering uses @napi-rs/canvas (pdfjs-dist's Node canvas).
import { createRequire } from 'node:module'

import { Files } from 'files-sdk'
import { r2 } from 'files-sdk/r2'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import pg from 'pg'

// keep in sync with src/lib/admin/pages.ts
const PAGE_RENDER_WIDTH = 2000
const PAGE_JPEG_QUALITY = 82
const pagesPrefix = (pdfKey) => {
  const id = /^pdf\/([0-9a-f-]{36})\.pdf$/.exec(pdfKey)?.[1]
  return id ? `pages/${id}/` : null
}

const force = process.argv.includes('--force')
const standardFontDataUrl =
  createRequire(import.meta.url)
    .resolve('pdfjs-dist/package.json')
    .replace(/package\.json$/, '') + 'standard_fonts/'
const files = new Files({ adapter: r2({ bucket: process.env.R2_BUCKET ?? 'b-profile' }) })

const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
const { rows } = await db.query(`
  SELECT "pdfKey" AS key FROM "Profile" WHERE "pdfKey" LIKE 'pdf/%'
  UNION SELECT key FROM "Asset" WHERE kind = 'pdf' AND "deletedAt" IS NULL`)
await db.end()

/** Bookmarks as { title, page (0-based), level }, like flattenOutline() in use-pdf.ts. */
async function outlineOf(doc) {
  const out = []
  const walk = async (nodes, level) => {
    for (const node of nodes) {
      try {
        const dest = typeof node.dest === 'string' ? await doc.getDestination(node.dest) : node.dest
        const ref = dest?.[0]
        if (ref != null)
          out.push({
            title: node.title,
            page: typeof ref === 'number' ? ref : await doc.getPageIndex(ref),
            level,
          })
      } catch {
        // broken destination: skip it
      }
      if (node.items?.length) await walk(node.items, level + 1)
    }
  }
  await walk((await doc.getOutline()) ?? [], 1)
  return out
}

/** The page's largest line of text, like pageHeading() in use-pdf.ts. */
async function headingOf(page) {
  const { items } = await page.getTextContent()
  const runs = items.flatMap((it) =>
    it.str?.trim() ? [{ str: it.str, size: Math.abs(it.transform[3]) }] : [],
  )
  const top = Math.max(0, ...runs.map((r) => r.size))
  return runs
    .filter((r) => r.size >= top * 0.9)
    .map((r) => r.str)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

for (const { key } of rows) {
  const prefix = pagesPrefix(key)
  if (!prefix) continue
  if (!force && (await files.exists(`${prefix}manifest.json`))) {
    console.log('skip (has pages)', key)
    continue
  }
  const t0 = Date.now()
  const data = new Uint8Array(await (await files.download(key)).arrayBuffer())
  const pdfBytes = data.byteLength // pdf.js transfers (detaches) the buffer to its worker
  const doc = await pdfjs.getDocument({ data, standardFontDataUrl }).promise
  const [{ info }, bookmarks] = await Promise.all([doc.getMetadata(), outlineOf(doc)])
  const headings = []
  let ratio = 1 / Math.SQRT2
  let bytes = 0
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const base = page.getViewport({ scale: 1 })
    if (i === 1) ratio = base.width / base.height
    const viewport = page.getViewport({ scale: PAGE_RENDER_WIDTH / base.width })
    const { canvas } = doc.canvasFactory.create(
      Math.floor(viewport.width),
      Math.floor(viewport.height),
    )
    await page.render({ canvas, viewport }).promise
    const jpeg = canvas.toBuffer('image/jpeg', PAGE_JPEG_QUALITY)
    await files.upload(`${prefix}${i}.jpg`, jpeg, { contentType: 'image/jpeg' })
    bytes += jpeg.length
    if (!bookmarks.length) {
      const heading = await headingOf(page).catch(() => '')
      if (heading && heading !== headings.at(-1)?.title)
        headings.push({ title: heading, page: i - 1, level: 1 })
    }
    page.cleanup()
  }
  const manifest = {
    v: 1,
    count: doc.numPages,
    ratio,
    title: info?.Title?.trim() ?? '',
    outline: bookmarks.length ? bookmarks : headings,
  }
  // manifest last: its presence means the set is complete
  await files.upload(`${prefix}manifest.json`, JSON.stringify(manifest), {
    contentType: 'application/json',
  })
  await doc.loadingTask.destroy()
  console.log(
    `done ${key}: ${doc.numPages} pages, ${(pdfBytes / 1e6).toFixed(1)} MB PDF → ${(bytes / 1e6).toFixed(1)} MB images, ${((Date.now() - t0) / 1000).toFixed(1)}s`,
  )
}
