'use client'

import { toast, Toaster } from '@yusufceng1z/ding-react'
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Download,
  Ellipsis,
  FileUp,
  BookOpen,
  LayoutGrid,
  RectangleVertical,
  Mail,
  Maximize,
  MessageCircle,
  Minimize,
  Phone,
  Share2,
  TableOfContents,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import {
  BookDecor,
  BookShadow,
  CtaButton,
  ErrorState,
  ICON_STROKE,
  LoadingState,
  OutlineButton,
  PageField,
  Scrubber,
  ThumbsPanel,
  TocPanel,
  ToolButton,
  ToolDivider,
  Wordmark,
  glass,
  glassShadow,
} from '@/components/flipbook/reader-parts'
import { createSlideEngine, type Engine } from '@/components/flipbook/slide-engine'
import { formatSpread, getHalves, getSpread } from '@/components/flipbook/spread'
import { type OutlineItem, type PdfState, usePdf } from '@/components/flipbook/use-pdf'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

export type FlipbookContact = { phone?: string; email?: string; zalo?: string; website?: string }

type Props = {
  src: string
  /** Shown while loading; replaced by the PDF metadata title once loaded. */
  title?: string
  logo?: string
  /** cover image shown while the PDF loads */
  cover?: string
  /** PDF size in bytes when known up front (the server may stream without Content-Length) */
  size?: number
  /**
   * Pre-rendered page images (lib/admin/pages.ts): when set, the PDF itself is never downloaded
   * for reading, only for "Tải xuống".
   */
  pageSet?: { pages: string[]; ratio: number; title: string; outline: OutlineItem[] }
  /** hand-written table of contents (Profile.toc), used instead of the PDF's own outline */
  toc?: OutlineItem[]
  contact?: FlipbookContact
  /** Where the download button points; omitted = no download button. */
  downloadHref?: string | null
  /** "Mở PDF" button and drag & drop of a local PDF (the /flipbook test page). */
  allowUpload?: boolean
  /** analytics hooks (public profile pages): first visible page, 1-based */
  onPageChange?: (page: number) => void
  onAction?: (type: 'contact' | 'share' | 'download', detail?: string) => void
  className?: string
}

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2]
/** Desktop text button → 44px bare icon button on mobile (Figma frame 13). */
const mobileIcon =
  'xsm:size-11 xsm:rounded-full xsm:border-0 xsm:bg-transparent xsm:p-0 xsm:text-reader-ink xsm:shadow-none xsm:ring-0 xsm:hover:bg-reader-ink/6 xsm:[&_svg:not([class*=size-])]:size-[1.375rem]'
const AUTO_HIDE_MS = 2500

const noopSubscribe = () => () => {}
const subscribeFullscreen = (cb: () => void) => {
  document.addEventListener('fullscreenchange', cb)
  return () => document.removeEventListener('fullscreenchange', cb)
}

export function FlipbookReader({
  src,
  title: fallbackTitle,
  logo,
  cover,
  size,
  pageSet,
  toc,
  contact,
  downloadHref,
  allowUpload = true,
  onPageChange,
  onAction,
  className,
}: Props) {
  const t = useTranslations('Flipbook')
  const format = useFormatter()
  const [attempt, setAttempt] = useState(0)

  // ---- local PDF picked via the upload button or dropped on the page (never leaves the browser) ----
  const [upload, setUpload] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fromPdf = usePdf(upload ?? (pageSet ? null : src), attempt)
  // stable object: the page-flip effect rebuilds the book whenever `pdf` changes identity
  const fromImages = useMemo<PdfState | null>(
    () => (pageSet ? { status: 'ready', ...pageSet } : null),
    [pageSet],
  )
  const pdf = (!upload && fromImages) || fromPdf
  // images mode is "ready" at once; keep the loading screen until the first spread is on screen
  const [built, setBuilt] = useState(false)
  const [decoded, setDecoded] = useState(0)
  // page images still decoding: the book is mounted (page-flip needs its host) but not shown yet
  const opening = !!fromImages && !upload && !built
  const ready = pdf.status === 'ready'
  const shown = ready && !opening
  const pages = ready ? pdf.pages : []
  const total = pages.length
  const srcName = upload?.name ?? decodeURIComponent(src.split('/').pop() ?? '')
  const title =
    (ready && pdf.title) || (upload ? '' : fallbackTitle) || srcName.replace(/\.pdf$/i, '')

  const mobile = useIsMobile()
  const ratio = ready ? pdf.ratio : 1 / Math.SQRT2
  // One page at a time on phones only; landscape PDFs also open as two-page spreads (owner's call).
  // one page at a time: always on phones, by choice on desktop (toolbar toggle)
  const [singlePage, setSinglePage] = useState(false)
  const portrait = mobile || singlePage
  const [index, setIndex] = useState(0)
  const indexRef = useRef(0)
  const [flipping, setFlipping] = useState(false)
  // Only the release/click animation, not the hover curl or a drag: moving the book under the
  // pointer then would push the corner away from it and loop (jitter on the cover).
  const [turning, setTurning] = useState(false)
  // A sheet actually travelling (drag or animation), as opposed to the hover corner curl.
  const [moving, setMoving] = useState(false)
  // Index once a turn has finished: page-flip reports the new index when the turn starts,
  // so paper-shaped overlays (shadow, edges) wait for this one.
  const [settled, setSettled] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [tocOpen, setTocOpen] = useState(false)
  const [thumbsOpen, setThumbsOpen] = useState(false)
  const [chrome, setChrome] = useState(true)

  const openFile = (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      toast.error(t('notPdf'))
      return
    }
    indexRef.current = 0
    setIndex(0)
    setSettled(0)
    setZoom(1)
    setThumbsOpen(false)
    setTocOpen(false)
    setUpload(file)
  }
  const hasFile = (e: React.DragEvent) => e.dataTransfer.types.includes('Files')

  const spread = getSpread(index, total, portrait)
  const label = shown ? formatSpread(spread, total) : formatSpread([], 0)

  // ---- book sizing (measured from the stage, which is laid out in rem) ----
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) =>
      setStage({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  let pageW = 0
  let pageH = 0
  if (stage.w > 0 && typeof document !== 'undefined') {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    // desktop: 3rem arrow + 2rem gap + 1rem margin on both sides; 1rem air above and below
    const sideW = mobile ? 1.5 * rem : 12 * rem
    const airH = 2 * rem
    if (portrait) {
      pageW = Math.min(stage.w - sideW, (stage.h - airH) * ratio)
      pageH = pageW / ratio
    } else {
      pageH = Math.min(stage.h - airH, (stage.w - sideW) / (2 * ratio))
      pageW = pageH * ratio
    }
    pageW = Math.floor(pageW)
    pageH = Math.floor(pageH)
  }
  const bookW = portrait ? pageW : pageW * 2

  // ---- page-flip engine, mounted on a node React doesn't manage ----
  // Engine page index = ours + lead (the blank before the cover in landscape).
  const lead = portrait ? 0 : 1
  const fromEngine = useCallback(
    (i: number) => Math.min(Math.max(i - lead, 0), Math.max(total - 1, 0)),
    [lead, total],
  )
  const hostRef = useRef<HTMLDivElement>(null)
  const flipRef = useRef<Engine | null>(null)
  useEffect(() => {
    const host = hostRef.current
    if (!host || !ready || pageW <= 0 || pageH <= 0) return
    let flip: Engine | undefined
    let cancelled = false

    ;(async () => {
      const imgs = pdf.pages.map((url, i) => {
        const img = document.createElement('img')
        img.src = url
        img.alt = t('pageAlt', { page: i + 1 })
        img.draggable = false
        img.className = 'size-full select-none'
        return img
      })
      // Decode the first spreads up front so the back of a turning page never flashes blank;
      // the rest keep loading in the background (they are separate image downloads).
      const firstSpreads = imgs.slice(0, 4)
      await Promise.all(
        firstSpreads.map((img) =>
          img
            .decode()
            .catch(() => {})
            .then(() => setDecoded((n) => n + 1)),
        ),
      )
      if (cancelled) return

      const book = document.createElement('div')
      book.style.width = `${bookW}px`
      book.style.height = `${pageH}px`
      const items = imgs.map((img) => {
        const page = document.createElement('div')
        page.className = 'bg-white'
        page.append(img)
        return page
      })
      // Landscape: transparent blanks beside the cover (and a lone back page) instead of showCover.
      // page-flip's showCover turns single-page spreads wrongly in soft mode (the page under a cover
      // being closed stays drawn); with blanks every turn is an ordinary two-page one.
      // A transparent blank shows the page beneath it, so it takes the (flat) canvas colour while
      // paper moves, and goes clear at rest so it never cuts the cover's shadow.
      const blanks: HTMLDivElement[] = []
      if (lead) {
        blanks.push(document.createElement('div'))
        if ((items.length + 1) % 2) blanks.push(document.createElement('div'))
        items.unshift(blanks[0])
        if (blanks[1]) items.push(blanks[1])
      }
      host.append(book)
      if (portrait) {
        // one page: slide instead of curling a lone page over itself
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        const engine = createSlideEngine(
          book,
          items,
          indexRef.current,
          {
            flip: (page) => {
              indexRef.current = page
              setIndex(page)
            },
            state: (state) => {
              setFlipping(state !== 'read')
              setTurning(state === 'flipping')
              setMoving(state === 'flipping')
              if (state === 'read') setSettled(indexRef.current)
            },
          },
          reduced,
        )
        flip = engine
        flipRef.current = engine
        setSettled(indexRef.current)
        setBuilt(true)
        return
      }
      const { PageFlip } = await import('page-flip')
      const pageFlip = new PageFlip(book, {
        width: pageW,
        height: pageH,
        size: 'fixed',
        showCover: false,
        usePortrait: portrait,
        startPage: indexRef.current + lead,
        maxShadowOpacity: 0.3,
        flippingTime: 800,
        mobileScrollSupport: false,
      })
      flip = pageFlip
      pageFlip.loadFromHTML(items)
      // The first/last page is "hard" by default (3D rotate that balloons on big pages).
      // A PDF cover is just paper: curl it like every other page.
      for (const p of pageFlip.getPageCollection().getPages()) p.setDensity('soft')
      setSettled(indexRef.current)
      pageFlip.on('flip', (e) => {
        indexRef.current = fromEngine(e.data as number)
        setIndex(indexRef.current)
      })
      // Any motion (incl. the hover corner curl) hides the overlays: they'd sit on top of moving paper.
      pageFlip.on('changeState', (e) => {
        setFlipping(e.data !== 'read')
        for (const b of blanks) b.classList.toggle('bg-reader-canvas', e.data !== 'read')
        setTurning(e.data === 'flipping')
        setMoving(e.data === 'flipping' || e.data === 'user_fold')
        if (e.data === 'read') setSettled(fromEngine(pageFlip.getCurrentPageIndex()))
      })
      flipRef.current = pageFlip
      setBuilt(true)
    })()

    return () => {
      cancelled = true
      flip?.destroy()
      flipRef.current = null
      setFlipping(false)
      setTurning(false)
      setMoving(false)
    }
  }, [ready, pdf, pageW, pageH, bookW, portrait, lead, fromEngine, t])

  const go = useCallback(
    (target: number) => {
      const flip = flipRef.current
      if (!flip || total === 0) return
      const n = Math.min(Math.max(target, 0), total - 1)
      if (Math.abs(n - indexRef.current) <= 2) flip.flip(n + lead)
      else {
        // turnToPage skips the animation (a long jump would flip one sheet anyway) and emits no event
        flip.turnToPage(n + lead)
        indexRef.current = fromEngine(flip.getCurrentPageIndex())
        setIndex(indexRef.current)
        setSettled(indexRef.current)
      }
    },
    [total, lead, fromEngine],
  )
  const next = useCallback(() => flipRef.current?.flipNext(), [])
  const prev = useCallback(() => flipRef.current?.flipPrev(), [])
  const zoomBy = useCallback((dir: 1 | -1) => {
    setZoom((z) => {
      const i = ZOOM_STEPS.indexOf(z)
      return ZOOM_STEPS[Math.min(Math.max(i + dir, 0), ZOOM_STEPS.length - 1)] ?? 1
    })
  }, [])

  // ---- fullscreen (iPhone Safari has no Fullscreen API → button hidden) ----
  const canFullscreen = useSyncExternalStore(
    noopSubscribe,
    () => document.fullscreenEnabled,
    () => false,
  )
  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => Boolean(document.fullscreenElement),
    () => false,
  )
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => {})
  }
  const fullscreenButton = canFullscreen && (
    <ToolButton
      aria-label={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
      onClick={toggleFullscreen}
    >
      {isFullscreen ? (
        <Minimize strokeWidth={ICON_STROKE} />
      ) : (
        <Maximize strokeWidth={ICON_STROKE} />
      )}
    </ToolButton>
  )

  // An uploaded file is already on the user's machine: no download button for it.
  const downloadButton = !upload && downloadHref && (
    <ToolButton
      aria-label={t('download')}
      asChild
    >
      <a
        href={downloadHref}
        onClick={() => onAction?.('download')}
        download
      >
        <Download strokeWidth={ICON_STROKE} />
      </a>
    </ToolButton>
  )

  // ---- auto-hide top bar + toolbar on desktop after idle ----
  const panelOpen = tocOpen || thumbsOpen
  const autoHide = !mobile && shown && !panelOpen
  const chromeVisible = chrome || !autoHide
  useEffect(() => {
    if (!autoHide) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        // keep it while the pointer rests on a bar
        if (document.querySelector('[data-chrome]:hover')) schedule()
        else setChrome(false)
      }, AUTO_HIDE_MS)
    }
    const wake = () => {
      setChrome(true)
      schedule()
    }
    schedule()
    window.addEventListener('pointermove', wake)
    window.addEventListener('keydown', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [autoHide])

  // ---- keyboard ----
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || target.closest('input, textarea, [role=dialog]'))
        return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') next()
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev()
      else if (e.key === 'Home') go(0)
      else if (e.key === 'End') go(total - 1)
      else if (e.key === 't' || e.key === 'T') setTocOpen((o) => !o)
      else if (e.key === '+' || e.key === '=') zoomBy(1)
      else if (e.key === '-') zoomBy(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, next, prev, go, total, zoomBy])

  useEffect(() => {
    if (total) onPageChange?.((getSpread(settled, total, portrait)[0] ?? 0) + 1)
  }, [settled, total, portrait, onPageChange])

  const share = async () => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title, url }).then(
        () => onAction?.('share', 'system'),
        () => {},
      )
      return
    }
    await navigator.clipboard.writeText(url)
    toast.success(t('copied'))
    onAction?.('share', 'copy')
  }

  const goAndClose = (i: number) => {
    go(i)
    setThumbsOpen(false)
    if (mobile) setTocOpen(false)
  }
  const outline = toc?.length && !upload ? toc : ready ? pdf.outline : []
  // no outline at all (e.g. text flattened to outlines): drop the button rather than open an empty panel
  const hasToc = !shown || outline.length > 0
  const sectionAt = (page: number) => outline.findLast((o) => o.page <= page)?.title
  const hasContact = Boolean(contact?.phone || contact?.email || contact?.zalo || contact?.website)
  const zaloHref = contact?.zalo
    ? /^https?:\/\//.test(contact.zalo)
      ? contact.zalo
      : `https://zalo.me/${contact.zalo.replace(/\D/g, '')}`
    : ''

  // download = first half of the bar, rendering pages = second half
  let loadPercent = 0
  let loadLabel = t(opening ? 'opening' : 'connecting')
  if (opening)
    loadPercent =
      (Math.min(decoded, 4) / Math.min(4, pdf.status === 'ready' ? pdf.pages.length : 4)) * 100
  if (pdf.status === 'loading') {
    const totalBytes = pdf.total > 0 ? pdf.total : (size ?? 0)
    const mb = (bytes: number) =>
      format.number(bytes / 1e6, { maximumFractionDigits: bytes < 1e7 ? 1 : 0 })
    if (pdf.pageCount > 0) {
      loadPercent = 50 + (pdf.rendered / pdf.pageCount) * 50
      loadLabel = t('rendering', { done: pdf.rendered, total: pdf.pageCount })
    } else if (totalBytes > 0 && pdf.loaded > 0) {
      loadPercent = Math.min(1, pdf.loaded / totalBytes) * 50
      loadLabel = t('downloading', { loaded: mb(pdf.loaded), total: mb(totalBytes) })
    }
  }

  // Center a lone cover / back page instead of leaving half the book empty.
  // Slides back to center as soon as a turn starts, so the turning page never leaves the screen.
  const halves = getHalves(settled, total, portrait)
  const shift = turning || halves.left === halves.right ? 0 : halves.right ? -pageW / 2 : pageW / 2
  // the arrows follow the visible page in, instead of waiting by the empty half of the spread
  const hug = Math.abs(shift) * zoom

  const hideable = cn(
    'transition-opacity duration-300',
    !chromeVisible && 'pointer-events-none opacity-0',
  )

  return (
    <TooltipProvider delayDuration={400}>
      <div
        className={cn(
          // a soft light behind the book, falling off into a navy-tinted edge
          'fixed inset-0 overflow-hidden bg-reader-canvas bg-[radial-gradient(60%_55%_at_50%_46%,rgba(255,255,255,0.95),rgba(255,255,255,0)_70%),radial-gradient(ellipse_110%_90%_at_50%_45%,transparent_45%,rgba(31,56,100,0.14))] font-(family-name:--font-reader) text-reader-ink select-none',
          className,
        )}
        onDragEnter={(e) => allowUpload && hasFile(e) && setDragging(true)}
        onDragOver={(e) => allowUpload && hasFile(e) && e.preventDefault()}
        onDragLeave={(e) => !e.relatedTarget && setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (allowUpload) openFile(e.dataTransfer.files[0])
        }}
      >
        {/* ---------- top bar ---------- */}
        <header
          data-chrome
          className={cn(
            'absolute inset-x-0 top-0 z-30 flex h-18 items-center gap-3 px-12 xsm:h-[calc(3.25rem+env(safe-area-inset-top))] xsm:gap-2 xsm:pt-[env(safe-area-inset-top)] xsm:pr-1 xsm:pl-4',
            hideable,
          )}
        >
          <Wordmark />
          <span
            aria-hidden
            className='h-5 w-px shrink-0 bg-reader-ink/12 xsm:hidden'
          />
          <h1 className='min-w-0 truncate text-[0.9375rem] leading-5 font-semibold tracking-[-0.009375rem] xsm:flex-1 xsm:text-[1.0625rem] xsm:leading-[1.375rem] xsm:tracking-[-0.010625rem]'>
            {title}
          </h1>
          {shown && (
            <span className='shrink-0 text-[0.8125rem] text-reader-muted tabular-nums xsm:hidden'>
              {t('tocSubtitle', { count: total })}
            </span>
          )}
          <span className='flex-1 xsm:hidden' />
          <p
            aria-live='polite'
            className='sr-only'
          >
            {shown ? t('pageMeta', { label }) : t('loadingMeta')}
          </p>

          {/* header actions sit in one glass tray, like the bottom toolbar (plain icons on phones) */}
          <div
            className={cn(
              'flex shrink-0 items-center gap-1 rounded-full bg-white/88 p-1.5 xsm:contents',
              glass,
              glassShadow,
            )}
          >
            {allowUpload && (
              <>
                <OutlineButton
                  className={cn('bg-transparent ring-0 hover:bg-reader-ink/6', mobileIcon)}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp strokeWidth={ICON_STROKE} />
                  <span className='xsm:sr-only'>{t('upload')}</span>
                </OutlineButton>
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='application/pdf,.pdf'
                  className='sr-only'
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => {
                    openFile(e.target.files?.[0])
                    e.target.value = '' // allow picking the same file again
                  }}
                />
              </>
            )}
            <OutlineButton
              className={cn('bg-transparent ring-0 hover:bg-reader-ink/6', mobileIcon)}
              onClick={share}
            >
              <Share2 strokeWidth={ICON_STROKE} />
              <span className='xsm:sr-only'>{t('share')}</span>
            </OutlineButton>

            {hasContact && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <CtaButton className={cn('shadow-none', mobileIcon)}>
                    <Phone strokeWidth={ICON_STROKE} />
                    <span className='xsm:sr-only'>{t('contact')}</span>
                  </CtaButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align='end'
                  sideOffset={8}
                  className='w-72 rounded-2xl p-1.5'
                >
                  <p className='px-2.5 pt-1.5 pb-2 text-[0.75rem] font-medium text-reader-muted'>
                    {t('contactTitle')}
                  </p>
                  {(
                    [
                      contact?.phone && {
                        type: 'phone',
                        href: `tel:${contact.phone.replace(/\s/g, '')}`,
                        icon: Phone,
                        tint: 'bg-emerald-500/12 text-emerald-700',
                        label: t('phoneLabel'),
                        value: contact.phone,
                      },
                      contact?.email && {
                        type: 'email',
                        href: `mailto:${contact.email}`,
                        icon: Mail,
                        tint: 'bg-sky-500/12 text-sky-700',
                        label: t('emailLabel'),
                        value: contact.email,
                      },
                      zaloHref && {
                        type: 'zalo',
                        href: zaloHref,
                        icon: MessageCircle,
                        tint: 'bg-[#0068ff]/12 text-[#0068ff]',
                        label: 'Zalo',
                        value: contact?.zalo?.replace(/^https?:\/\//, '') ?? t('zalo'),
                        external: true,
                      },
                      contact?.website && {
                        type: 'website',
                        href: contact.website,
                        icon: Globe,
                        tint: 'bg-reader-accent/10 text-reader-accent',
                        label: t('website'),
                        value: contact.website.replace(/^https?:\/\//, '').replace(/\/$/, ''),
                        external: true,
                      },
                    ].filter(Boolean) as {
                      type: string
                      href: string
                      icon: typeof Phone
                      tint: string
                      label: string
                      value: string
                      external?: boolean
                    }[]
                  ).map((c) => (
                    <DropdownMenuItem
                      key={c.type}
                      asChild
                      className='gap-3 rounded-xl px-2.5 py-2'
                    >
                      <a
                        href={c.href}
                        onClick={() => onAction?.('contact', c.type)}
                        {...(c.external && { target: '_blank', rel: 'noreferrer' })}
                      >
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4 ${c.tint}`}
                        >
                          <c.icon strokeWidth={ICON_STROKE} />
                        </span>
                        <span className='grid min-w-0 flex-1 gap-0.5'>
                          <span className='text-[0.75rem] leading-4 text-reader-muted'>
                            {c.label}
                          </span>
                          <span className='truncate leading-5 font-medium text-reader-ink'>
                            {c.value}
                          </span>
                        </span>
                      </a>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        {/* ---------- stage ---------- */}
        <main
          ref={stageRef}
          className='absolute inset-x-0 top-18 bottom-24 xsm:top-[calc(3.25rem+env(safe-area-inset-top))] xsm:bottom-[calc(4rem+env(safe-area-inset-bottom))]'
        >
          {(pdf.status === 'loading' || opening) && (
            <LoadingState
              title={title}
              logo={logo}
              cover={upload ? undefined : cover}
              percent={loadPercent}
              label={loadLabel}
            />
          )}
          {pdf.status === 'error' && (
            <ErrorState
              code={pdf.code}
              src={upload ? undefined : (downloadHref ?? undefined)}
              onRetry={() => setAttempt((a) => a + 1)}
            />
          )}

          {ready && (
            <div
              aria-hidden={opening || undefined}
              className={cn(
                'flex-center size-full gap-8 animate-in duration-500 fade-in zoom-in-[0.97]',
                opening && 'pointer-events-none invisible',
              )}
            >
              <span
                className={arrowSlide}
                style={{ transform: `translateX(${hug}px)` }}
              >
                <ArrowButton
                  label={t('prev')}
                  onClick={prev}
                  disabled={index === 0}
                >
                  <ChevronLeft strokeWidth={ICON_STROKE} />
                </ArrowButton>
              </span>

              <div
                className='relative shrink-0 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]'
                style={{
                  width: bookW,
                  height: pageH,
                  transform: `translateX(${shift}px) scale(${zoom})`,
                }}
              >
                <BookShadow
                  index={settled}
                  total={total}
                  portrait={portrait}
                  pageW={pageW}
                  moving={moving}
                />
                <div
                  ref={hostRef}
                  className='size-full'
                />
                <BookDecor
                  index={settled}
                  total={total}
                  portrait={portrait}
                  pageW={pageW}
                  flipping={flipping}
                />
              </div>

              <span
                className={arrowSlide}
                style={{ transform: `translateX(${-hug}px)` }}
              >
                <ArrowButton
                  label={t('next')}
                  onClick={next}
                  disabled={spread.at(-1) === total - 1}
                >
                  <ChevronRight strokeWidth={ICON_STROKE} />
                </ArrowButton>
              </span>
            </div>
          )}
        </main>

        {thumbsOpen && shown && (
          <ThumbsPanel
            pages={pages}
            index={index}
            portrait={portrait}
            onGo={goAndClose}
          />
        )}

        {/* ---------- desktop toolbar: one bar, page controls in the middle ---------- */}
        <div
          data-chrome
          className={cn(
            'absolute inset-x-0 bottom-6 z-30 flex justify-center px-6 xsm:hidden',
            hideable,
          )}
        >
          <div
            role='toolbar'
            className={cn(
              'flex max-w-full items-center gap-0.5 rounded-full bg-white/88 p-1.5',
              glass,
              glassShadow,
            )}
          >
            {hasToc && (
              <ToolButton
                aria-label={t('toc')}
                aria-pressed={tocOpen}
                disabled={!shown}
                onClick={() => setTocOpen((o) => !o)}
              >
                <TableOfContents strokeWidth={ICON_STROKE} />
              </ToolButton>
            )}
            <ToolButton
              aria-label={t('thumbnails')}
              aria-pressed={thumbsOpen}
              disabled={!shown}
              onClick={() => setThumbsOpen((o) => !o)}
            >
              <LayoutGrid strokeWidth={ICON_STROKE} />
            </ToolButton>
            {/* the icon shows the view it switches to */}
            <ToolButton
              aria-label={t(singlePage ? 'doublePage' : 'singlePage')}
              disabled={!shown}
              onClick={() => setSinglePage((v) => !v)}
            >
              {singlePage ? (
                <BookOpen strokeWidth={ICON_STROKE} />
              ) : (
                <RectangleVertical strokeWidth={ICON_STROKE} />
              )}
            </ToolButton>
            <ToolDivider />
            <ToolButton
              aria-label={t('prev')}
              disabled={!shown || index === 0}
              onClick={prev}
            >
              <ChevronLeft strokeWidth={ICON_STROKE} />
            </ToolButton>
            <PageField
              label={label}
              current={spread[0] ?? 0}
              total={total}
              disabled={!shown}
              onGo={go}
            />
            <ToolButton
              aria-label={t('next')}
              disabled={!shown || spread.at(-1) === total - 1}
              onClick={next}
            >
              <ChevronRight strokeWidth={ICON_STROKE} />
            </ToolButton>
            {/* the page slider lives in the bar now, not as a second strip above it */}
            <span className='mx-3 flex w-72 shrink items-center'>
              {shown && (
                <Scrubber
                  index={spread[0] ?? 0}
                  total={total}
                  pages={pages}
                  sectionAt={sectionAt}
                  onSeek={go}
                  className='w-full max-w-none'
                />
              )}
            </span>
            <ToolDivider />
            <ToolButton
              aria-label={t('zoomOut')}
              disabled={!shown || zoom === ZOOM_STEPS[0]}
              onClick={() => zoomBy(-1)}
            >
              <ZoomOut strokeWidth={ICON_STROKE} />
            </ToolButton>
            <button
              type='button'
              aria-label={t('zoomReset')}
              disabled={!shown}
              onClick={() => setZoom(1)}
              className='flex-center h-10 w-14 shrink-0 rounded-full font-(family-name:--font-reader-mono) text-[0.75rem] leading-4 font-medium text-reader-ink/75 tabular-nums transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-reader-ink/6 hover:text-reader-ink active:scale-[0.94]'
            >
              {shown ? `${Math.round(zoom * 100)}%` : t('fit')}
            </button>
            <ToolButton
              aria-label={t('zoomIn')}
              disabled={!shown || zoom === ZOOM_STEPS.at(-1)}
              onClick={() => zoomBy(1)}
            >
              <ZoomIn strokeWidth={ICON_STROKE} />
            </ToolButton>
            <ToolDivider />
            {fullscreenButton}
            {downloadButton}
          </div>
        </div>

        {/* ---------- mobile bottom bar ---------- */}
        <nav
          className={cn(
            'absolute inset-x-0 bottom-0 z-30 hidden pb-[env(safe-area-inset-bottom)] ring-0 shadow-[0_-1px_0_rgba(20,26,38,0.08)] xsm:block',
            glass,
          )}
        >
          <div className='flex h-16 items-center justify-between px-3'>
            {hasToc && (
              <ToolButton
                aria-label={t('toc')}
                disabled={!shown}
                onClick={() => setTocOpen(true)}
              >
                <TableOfContents strokeWidth={ICON_STROKE} />
              </ToolButton>
            )}
            <ToolButton
              aria-label={t('prev')}
              disabled={!shown || index === 0}
              onClick={prev}
            >
              <ChevronLeft strokeWidth={ICON_STROKE} />
            </ToolButton>
            <PageField
              label={label}
              current={spread[0] ?? 0}
              total={total}
              disabled={!shown}
              onGo={go}
            />
            <ToolButton
              aria-label={t('next')}
              disabled={!shown || spread.at(-1) === total - 1}
              onClick={next}
            >
              <ChevronRight strokeWidth={ICON_STROKE} />
            </ToolButton>
            <ToolButton
              aria-label={t('thumbnails')}
              aria-pressed={thumbsOpen}
              disabled={!shown}
              onClick={() => setThumbsOpen((o) => !o)}
            >
              <LayoutGrid strokeWidth={ICON_STROKE} />
            </ToolButton>
            {(canFullscreen || (!upload && downloadHref)) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <ToolButton aria-label={t('more')}>
                    <Ellipsis strokeWidth={ICON_STROKE} />
                  </ToolButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align='end'
                  side='top'
                  className='min-w-48'
                >
                  {canFullscreen && (
                    <DropdownMenuItem onSelect={toggleFullscreen}>
                      {isFullscreen ? (
                        <Minimize strokeWidth={ICON_STROKE} />
                      ) : (
                        <Maximize strokeWidth={ICON_STROKE} />
                      )}
                      {isFullscreen ? t('exitFullscreen') : t('fullscreen')}
                    </DropdownMenuItem>
                  )}
                  {!upload && downloadHref && (
                    <DropdownMenuItem asChild>
                      <a
                        href={downloadHref}
                        onClick={() => onAction?.('download')}
                        download
                      >
                        <Download strokeWidth={ICON_STROKE} />
                        {t('download')}
                      </a>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </nav>

        <TocPanel
          open={tocOpen}
          onOpenChange={setTocOpen}
          side={mobile ? 'bottom' : 'left'}
          title={title}
          total={total}
          outline={outline}
          currentPage={spread[0] ?? 0}
          onGo={goAndClose}
        />
        {dragging && (
          <div className='pointer-events-none fixed inset-3 z-50 flex-center rounded-2xl border-2 border-dashed border-reader-accent bg-reader-accent/8 backdrop-blur-[2px] animate-in fade-in'>
            <p className='flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[0.9375rem] font-medium shadow-[0_1rem_3rem_rgba(0,0,0,0.16)]'>
              <FileUp
                className='size-5 text-reader-accent'
                strokeWidth={ICON_STROKE}
              />
              {t('dropHint')}
            </p>
          </div>
        )}
        <Toaster position='bottom-right' />
      </div>
    </TooltipProvider>
  )
}

const arrowSlide = 'shrink-0 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]'

function ArrowButton({
  label,
  children,
  ...props
}: React.ComponentProps<'button'> & { label: string }) {
  return (
    <ToolButton
      aria-label={label}
      className={cn(
        glass,
        glassShadow,
        'size-14 shrink-0 bg-white/85 text-reader-accent [&_svg]:size-6 transition-[transform,background-color,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-white active:translate-y-0 active:scale-95 disabled:opacity-0 xsm:hidden',
      )}
      {...props}
    >
      {children}
    </ToolButton>
  )
}
