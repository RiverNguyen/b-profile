'use client'

import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'

export type OutlineItem = { title: string; page: number; level: number }

export type PdfState =
  | { status: 'loading'; loaded: number; total: number; rendered: number; pageCount: number }
  | { status: 'error'; code: string }
  | {
      status: 'ready'
      /** PDF metadata title, '' when absent */
      title: string
      /** Object URLs of rendered pages, index = page - 1 */
      pages: string[]
      /** width / height of page 1 */
      ratio: number
      outline: OutlineItem[]
    }

// ~2× the largest on-screen page width, keeps text sharp on retina.
const RENDER_WIDTH = 1400

export async function flattenOutline(doc: PDFDocumentProxy): Promise<OutlineItem[]> {
  const out: OutlineItem[] = []
  type Node = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>[number]
  const walk = async (nodes: Node[], level: number) => {
    for (const node of nodes) {
      try {
        const dest = typeof node.dest === 'string' ? await doc.getDestination(node.dest) : node.dest
        const ref = dest?.[0]
        if (ref != null) {
          const index = typeof ref === 'number' ? ref : await doc.getPageIndex(ref)
          out.push({ title: node.title, page: index, level })
        }
      } catch {
        // broken destination: skip the entry, keep the rest of the outline
      }
      if (node.items?.length) await walk(node.items, level + 1)
    }
  }
  await walk((await doc.getOutline()) ?? [], 1)
  return out
}

type PdfPage = Awaited<ReturnType<PDFDocumentProxy['getPage']>>

/** The page's largest line of text: stands in for a heading when the PDF has no bookmarks. */
export async function pageHeading(page: PdfPage): Promise<string> {
  const { items } = await page.getTextContent()
  const runs = items.flatMap((it) =>
    'str' in it && it.str.trim() ? [{ str: it.str, size: Math.abs(it.transform[3]) }] : [],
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

const LOADING: PdfState = { status: 'loading', loaded: 0, total: 0, rendered: 0, pageCount: 0 }

/**
 * `source`: a same-origin URL, or a local File (read in memory: CSP blocks fetching blob: URLs).
 * null = nothing to load (the reader has pre-rendered page images instead).
 */
export function usePdf(source: string | File | null, attempt: number) {
  const [state, setState] = useState<PdfState>(LOADING)
  // Reset during render when the input changes (not in the effect, avoids a cascading render).
  const id =
    source === null || typeof source === 'string'
      ? String(source)
      : `${source.name}:${source.size}:${source.lastModified}`
  const key = `${attempt}:${id}`
  const [prevKey, setPrevKey] = useState(key)
  if (prevKey !== key) {
    setPrevKey(key)
    setState(LOADING)
  }

  useEffect(() => {
    if (source === null) return
    let cancelled = false
    const urls: string[] = []
    let destroy: (() => void) | undefined

    ;(async () => {
      // pdfjs touches DOM globals at import time, so load it only in the browser.
      // legacy build: the modern one needs Chrome 140+/Safari 18.2+ (Uint8Array#toHex).
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString()

      const task = pdfjs.getDocument(
        typeof source === 'string'
          ? { url: source }
          : { data: new Uint8Array(await source.arrayBuffer()) },
      )
      if (cancelled) return void task.destroy()
      destroy = () => void task.destroy()
      task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
        if (!cancelled) setState((s) => (s.status === 'loading' ? { ...s, loaded, total } : s))
      }
      const doc = await task.promise

      const [{ info }, outline] = await Promise.all([doc.getMetadata(), flattenOutline(doc)])
      const title = (info as { Title?: string }).Title?.trim() ?? ''

      // shortcut: renders every page up front; fine for profile-sized PDFs (<~60 pages), virtualize for bigger ones.
      let ratio = 1 / Math.SQRT2
      const headings: OutlineItem[] = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const base = page.getViewport({ scale: 1 })
        if (i === 1) ratio = base.width / base.height
        const viewport = page.getViewport({ scale: RENDER_WIDTH / base.width })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        await page.render({ canvas, viewport }).promise
        if (outline.length === 0) {
          const heading = await pageHeading(page).catch(() => '')
          // consecutive pages with the same heading (a section spanning pages) list once
          if (heading && heading !== headings.at(-1)?.title)
            headings.push({ title: heading, page: i - 1, level: 1 })
        }
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
        if (cancelled) return
        urls.push(blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/jpeg', 0.9))
        setState((s) =>
          s.status === 'loading' ? { ...s, rendered: i, pageCount: doc.numPages } : s,
        )
      }
      if (!cancelled)
        setState({
          status: 'ready',
          title,
          pages: [...urls],
          ratio,
          outline: outline.length ? outline : headings,
        })
    })().catch((error: unknown) => {
      if (cancelled) return
      console.error(error)
      setState({ status: 'error', code: (error as Error)?.name || 'UnknownError' })
    })

    return () => {
      cancelled = true
      destroy?.()
      urls.forEach((u) => u.startsWith('blob:') && URL.revokeObjectURL(u))
    }
  }, [source, attempt])

  return state
}
