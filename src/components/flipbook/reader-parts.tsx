'use client'

import { ChevronLeft, ChevronRight, Download, FileExclamationPoint, RefreshCw } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import type { Swiper as SwiperApi } from 'swiper'
import { FreeMode, Mousewheel } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import 'swiper/css/free-mode'

import { getHalves, getSpread } from '@/components/flipbook/spread'
import type { OutlineItem } from '@/components/flipbook/use-pdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export const ICON_STROKE = 1.5

/** Shared surface of the floating toolbar, arrows and mobile bars. */
export const glass = 'bg-white/72 ring-1 ring-reader-ink/6 backdrop-blur-xl backdrop-saturate-150'
/** Diffuse, tinted to the brand navy (never a flat black drop shadow). */
export const glassShadow =
  'shadow-[0_1.25rem_2.5rem_-1rem_rgba(31,56,100,0.28),0_0.25rem_0.75rem_-0.25rem_rgba(31,56,100,0.12)]'
/** Spring-like ease shared by every transition in the reader. */
export const ease = 'ease-[cubic-bezier(0.32,0.72,0,1)]'

export function Wordmark({ className }: { className?: string }) {
  return (
    <Image
      src='/logo.png'
      alt='Bateco'
      width={1603}
      height={453}
      priority
      className={cn('h-7 w-auto shrink-0 xsm:h-6', className)}
    />
  )
}

/** Icon button; its aria-label doubles as the tooltip (pointer devices only). */
export function ToolButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  const button = (
    <Button
      variant='ghost'
      className={cn(
        'size-10 rounded-full p-0 text-reader-ink/75 transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-reader-ink/6 hover:text-reader-ink active:scale-[0.92] disabled:opacity-30 aria-pressed:bg-reader-accent aria-pressed:text-white aria-pressed:hover:bg-reader-accent/90 xsm:size-11 [&_svg:not([class*=size-])]:size-[1.125rem] xsm:[&_svg:not([class*=size-])]:size-[1.375rem]',
        className,
      )}
      {...props}
    />
  )
  const label = props['aria-label']
  if (!label) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side='top'
        sideOffset={8}
        className='rounded-md bg-reader-ink px-2 py-1 text-[0.75rem] font-medium text-white xsm:hidden [&_svg]:bg-reader-ink [&_svg]:fill-reader-ink'
      >
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function ToolDivider() {
  return (
    <span
      aria-hidden
      className='flex-center h-10 w-3 shrink-0'
    >
      <span className='h-5 w-px bg-reader-ink/10' />
    </span>
  )
}

/** Shows "8–9 / 14"; on focus becomes an editable page number. */
export function PageField({
  label,
  current,
  total,
  disabled,
  onGo,
}: {
  label: string
  current: number
  total: number
  disabled?: boolean
  onGo: (index: number) => void
}) {
  const t = useTranslations('Flipbook')
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <div className='flex-center h-11 w-28 shrink-0 xsm:w-20'>
      <Input
        aria-label={t('pageField')}
        inputMode='numeric'
        disabled={disabled}
        // Empty draft + placeholder instead of select(): select() re-focuses the field if it runs late.
        value={draft ?? label}
        placeholder={String(current + 1)}
        onFocus={() => setDraft('')}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            const n = Number.parseInt(draft ?? '', 10)
            if (Number.isFinite(n)) onGo(Math.min(Math.max(n, 1), total) - 1)
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') e.currentTarget.blur()
        }}
        className='h-8 w-28 rounded-full border-0 xsm:h-9 xsm:w-20 bg-reader-ink/5 px-2 text-center text-[0.8125rem] leading-4 font-medium text-reader-ink tabular-nums shadow-none placeholder:text-reader-muted focus-visible:ring-2 focus-visible:ring-reader-accent/40 md:text-[0.8125rem]'
      />
    </div>
  )
}

export function Scrubber({
  index,
  total,
  pages,
  sectionAt,
  onSeek,
  className,
}: {
  index: number
  total: number
  pages: string[]
  sectionAt: (page: number) => string | undefined
  onSeek: (index: number) => void
  className?: string
}) {
  const t = useTranslations('Flipbook')
  const ref = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ x: number; page: number } | null>(null)
  const last = Math.max(total - 1, 1)

  const at = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect()
    const f = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1)
    return { x: f * rect.width, page: Math.round(f * last) }
  }

  return (
    <div
      ref={ref}
      role='slider'
      tabIndex={0}
      aria-label={t('progress')}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={index + 1}
      className={cn(
        'group relative -my-2 w-160 max-w-[calc(100vw-4rem)] cursor-pointer py-2 outline-none focus-visible:ring-2 focus-visible:ring-reader-accent/40',
        className,
      )}
      onPointerMove={(e) => setHover(at(e.clientX))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => onSeek(at(e.clientX).page)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onSeek(Math.min(index + 1, total - 1))
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onSeek(Math.max(index - 1, 0))
        e.stopPropagation()
      }}
    >
      <div className='h-1 overflow-hidden rounded-full bg-reader-ink/10 transition-[height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:h-1.5'>
        <div
          className='h-full rounded-full bg-reader-accent transition-[width] duration-300'
          style={{ width: `${(index / last) * 100}%` }}
        />
      </div>
      {/* current position, so the bar reads as a control before it is hovered */}
      <Knob
        className={cn(
          'transition-[left,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]',
          hover && 'opacity-0',
        )}
        left={`${(index / last) * 100}%`}
      />

      {hover && (
        <>
          <div
            className='pointer-events-none absolute bottom-[calc(100%+0.5rem)] flex w-34 -translate-x-1/2 flex-col items-center gap-2 overflow-hidden rounded-xl bg-white p-2 shadow-[0_1.25rem_2.5rem_-1rem_rgba(31,56,100,0.35)] ring-1 ring-reader-ink/6 animate-in duration-150 fade-in zoom-in-95'
            style={{ left: hover.x }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- blob URL rendered by pdf.js */}
            <img
              src={pages[hover.page]}
              alt=''
              className='h-auto w-30 rounded-[0.125rem] border border-black/10 bg-white'
            />
            <span className='rounded-full bg-reader-ink px-2.5 py-[0.1875rem] text-[0.75rem] leading-4 font-medium text-white tabular-nums'>
              {t('previewPage', { page: hover.page + 1, total })}
            </span>
            {sectionAt(hover.page) && (
              <span className='w-full truncate text-center text-[0.75rem] leading-4 text-reader-muted'>
                {sectionAt(hover.page)}
              </span>
            )}
          </div>
          <Knob
            className='scale-110'
            left={hover.x}
          />
        </>
      )}
    </div>
  )
}

function Knob({ left, className }: { left: number | string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-reader-accent shadow-[0_0.125rem_0.5rem_rgba(31,56,100,0.45)] ring-2 ring-white',
        className,
      )}
      style={{ left }}
    />
  )
}

type DecorProps = { index: number; total: number; portrait: boolean; pageW: number }

/** Box behind the paper; a box-shadow here is cheap, unlike a filter on the animating book. */
export function BookShadow({
  index,
  total,
  portrait,
  pageW,
  moving,
}: DecorProps & { moving: boolean }) {
  const halves = getHalves(index, total, portrait)
  // While a sheet turns, only cover halves that hold paper on both sides of the turn: turning back
  // to the cover (or on to a lone back page) empties one half, and a shadow around it reads as a frame.
  const spread = getSpread(index, total, portrait)
  const before = spread[0] > 0 ? getHalves(spread[0] - 1, total, portrait) : halves
  const after =
    (spread.at(-1) ?? 0) < total - 1 ? getHalves(spread.at(-1)! + 1, total, portrait) : halves
  const left = halves.left && (!moving || before.left)
  const right = halves.right && (!moving || after.right)
  return (
    <div
      aria-hidden
      className='pointer-events-none absolute inset-y-0 rounded-[0.125rem] shadow-[0_2rem_3rem_-1rem_rgba(20,26,38,0.32),0_0.6rem_1rem_rgba(20,26,38,0.1),0_0.07rem_0.07rem_rgba(20,26,38,0.08)] transition-[left,right] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]'
      style={{ left: left ? 0 : pageW, right: right ? 0 : pageW }}
    />
  )
}

/** Paper edges, spine shadow and binding shadow over the flipbook; hidden while a page turns. */
export function BookDecor({
  index,
  total,
  portrait,
  pageW,
  flipping,
}: DecorProps & { flipping: boolean }) {
  const spread = getSpread(index, total, portrait)
  if (spread.length === 0) return null
  const halves = getHalves(index, total, portrait)
  const frac = total > 1 ? spread[0] / (total - 1) : 0
  // 1–3 stacked lines per side, more paper where more pages remain.
  const leftLines = spread[0] === 0 ? 0 : Math.max(1, Math.round(frac * 3))
  const rightLines = spread.at(-1) === total - 1 ? 0 : Math.max(1, Math.round((1 - frac) * 3))

  const lines = (count: number, side: 'left' | 'right') =>
    Array.from({ length: count }, (_, i) => (
      <span
        key={`${side}${i}`}
        className={cn(
          'absolute w-px',
          i % 2 ? 'bg-white' : 'bg-reader-edge',
          i === count - 1 &&
            (side === 'left'
              ? 'shadow-[-1px_0_1px_rgba(0,0,0,0.1)]'
              : 'shadow-[1px_0_1px_rgba(0,0,0,0.1)]'),
        )}
        // contiguous 1px sheets: gaps between them read as a stray stripe
        style={{ [side]: -(i + 1), top: i * 0.5, bottom: i * 0.5 }}
      />
    ))

  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-y-0 transition-opacity duration-200',
        flipping ? 'opacity-0' : 'opacity-100 delay-75',
      )}
      style={{ left: halves.left ? 0 : pageW, right: halves.right ? 0 : pageW }}
    >
      {lines(leftLines, 'left')}
      {lines(rightLines, 'right')}
      {portrait && (
        <span className='absolute inset-y-0 left-0 w-4 bg-linear-to-r from-black/14 via-black/5 via-40% to-transparent' />
      )}
      {!portrait && halves.left && halves.right && (
        <>
          <span className='absolute inset-y-0 left-1/2 w-[4.7%] -translate-x-1/2 bg-[linear-gradient(90deg,rgba(0,0,0,0)_0%,rgba(0,0,0,0.039)_25%,rgba(0,0,0,0.122)_42%,rgba(0,0,0,0.22)_48.5%,rgba(0,0,0,0.278)_50%,rgba(0,0,0,0.22)_51.5%,rgba(0,0,0,0.122)_58%,rgba(0,0,0,0.039)_75%,rgba(0,0,0,0)_100%)] mix-blend-multiply' />
          <span className='absolute inset-y-0 left-[calc(50%-0.125rem)] w-px bg-white/18' />
          <span className='absolute inset-y-0 left-[calc(50%+0.125rem)] w-px bg-white/18' />
        </>
      )}
    </div>
  )
}

export function TocPanel({
  open,
  onOpenChange,
  side,
  title,
  total,
  outline,
  currentPage,
  onGo,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  side: 'left' | 'bottom'
  title: string
  total: number
  outline: OutlineItem[]
  currentPage: number
  onGo: (index: number) => void
}) {
  const t = useTranslations('Flipbook')
  // Deepest/last entry starting on or before the current page.
  const current = outline.findLastIndex((item) => item.page <= currentPage)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      modal={side === 'bottom'}
    >
      <SheetContent
        side={side}
        className='gap-0 border-black/6 bg-white p-0 text-reader-ink shadow-[0_1rem_3rem_rgba(0,0,0,0.16)] data-[side=bottom]:max-h-[80dvh] data-[side=bottom]:rounded-t-2xl data-[side=left]:w-80 data-[side=left]:sm:max-w-80 [&>[data-slot=sheet-close]]:top-3.5 [&>[data-slot=sheet-close]]:right-2.5 [&>[data-slot=sheet-close]]:size-11 [&>[data-slot=sheet-close]]:rounded-full [&>[data-slot=sheet-close]_svg]:size-5'
      >
        <SheetHeader className='h-18 shrink-0 justify-center gap-0 border-b border-black/10 py-0 pr-14 pl-5'>
          <SheetTitle className='text-[0.9375rem] leading-5 font-medium tracking-[-0.009375rem]'>
            {t('toc')}
          </SheetTitle>
          <SheetDescription className='truncate text-[0.75rem] leading-4 text-reader-muted'>
            {title} · {t('tocSubtitle', { count: total })}
          </SheetDescription>
        </SheetHeader>

        <nav className='hidden_scroll flex-1 overflow-y-auto px-3 pt-2 pb-4'>
          {outline.length === 0 && (
            <p className='px-2 py-3 text-[0.875rem] text-reader-muted'>{t('tocEmpty')}</p>
          )}
          {outline.map((item, i) => (
            <button
              key={`${item.title}-${i}`}
              type='button'
              aria-current={i === current ? 'page' : undefined}
              onClick={() => onGo(item.page)}
              className={cn(
                'flex h-11 w-full items-center gap-2 rounded-md pr-3 text-left text-[0.875rem] leading-5 outline-none hover:bg-black/4 focus-visible:ring-2 focus-visible:ring-reader-accent/40 aria-[current=page]:bg-reader-accent/12 aria-[current=page]:text-reader-accent-text',
              )}
              style={{ paddingLeft: `${0.5 + (item.level - 1) * 1.75}rem` }}
            >
              <span className='min-w-0 flex-1 truncate'>{item.title}</span>
              <span
                className={cn(
                  'shrink-0 text-[0.75rem] leading-4 tabular-nums',
                  i === current ? 'text-reader-accent-text' : 'text-reader-muted',
                )}
              >
                {item.page + 1}
              </span>
            </button>
          ))}
        </nav>

        <div className='flex h-12 shrink-0 items-center gap-1.5 border-t border-black/10 pl-5 text-[0.75rem] leading-4 text-reader-muted xsm:hidden'>
          <Kbd>T</Kbd> {t('kbdToggle')}
          <span className='w-2' />
          <Kbd>Esc</Kbd> {t('kbdClose')}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className='rounded-[0.25rem] border border-black/10 px-1.5 py-0.5 font-(family-name:--font-reader-mono) text-[0.75rem] leading-4 font-medium'>
      {children}
    </kbd>
  )
}

export function ThumbsPanel({
  pages,
  index,
  portrait,
  onGo,
}: {
  pages: string[]
  index: number
  portrait: boolean
  onGo: (index: number) => void
}) {
  const t = useTranslations('Flipbook')
  const total = pages.length
  const groups: number[][] = []
  for (let i = 0; i < total;) {
    const g = getSpread(i, total, portrait)
    groups.push(g)
    i = g.at(-1)! + 1
  }
  const currentFirst = getSpread(index, total, portrait)[0]
  const [swiper, setSwiper] = useState<SwiperApi | null>(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  const syncEdge = (sw: SwiperApi) => setEdge({ start: sw.isBeginning, end: sw.isEnd })
  const currentGroup = Math.max(
    groups.findIndex((g) => g[0] === currentFirst),
    0,
  )

  return (
    <div
      role='listbox'
      aria-label={t('thumbnails')}
      className='absolute bottom-[7.5rem] left-1/2 z-20 w-[84rem] max-w-[calc(100%-2rem)] -translate-x-1/2 overflow-hidden rounded-2xl bg-white/92 py-2.5 shadow-[0_1.25rem_2.5rem_-1rem_rgba(31,56,100,0.3)] ring-1 ring-reader-ink/6 backdrop-blur-xl animate-in duration-200 fade-in slide-in-from-bottom-2 xsm:bottom-[calc(4rem+env(safe-area-inset-bottom))] xsm:w-full xsm:max-w-full xsm:rounded-none xsm:rounded-t-2xl xsm:py-2'
    >
      {/* drag (mouse or touch), trackpad or wheel; momentum via free mode */}
      <Swiper
        modules={[FreeMode, Mousewheel]}
        slidesPerView='auto'
        freeMode={{ enabled: true, sticky: false, momentumRatio: 0.6 }}
        mousewheel={{ forceToAxis: false, sensitivity: 0.8 }}
        grabCursor
        slidesOffsetBefore={portrait ? 4 : 12}
        slidesOffsetAfter={portrait ? 4 : 12}
        onSwiper={(sw) => {
          setSwiper(sw)
          sw.slideTo(Math.max(currentGroup - 1, 0), 0)
          syncEdge(sw)
        }}
        onProgress={syncEdge}
        onResize={syncEdge}
        // room inside the clipped track for the selection ring and the hover lift
        className='!px-0 !pt-1.5 !pb-1'
      >
        {groups.map((g) => {
          const selected = g[0] === currentFirst
          return (
            <SwiperSlide
              key={g[0]}
              className='!w-auto px-3 xsm:px-2'
            >
              <button
                type='button'
                role='option'
                aria-selected={selected}
                onClick={() => onGo(g[0])}
                className='group flex cursor-grab flex-col items-center gap-2 outline-none active:cursor-grabbing'
              >
                <span
                  className={cn(
                    'flex h-30 overflow-hidden rounded-md bg-white ring-1 ring-reader-ink/10 transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-y-0.5 group-hover:shadow-[0_0.75rem_1.5rem_-0.75rem_rgba(31,56,100,0.45)] group-focus-visible:ring-2 group-focus-visible:ring-reader-accent/50 xsm:h-26',
                    selected && 'ring-2 ring-reader-accent',
                  )}
                >
                  {g.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element -- blob URL rendered by pdf.js
                    <img
                      key={p}
                      src={pages[p]}
                      alt={t('pageAlt', { page: p + 1 })}
                      className='pointer-events-none h-full w-auto'
                      draggable={false}
                    />
                  ))}
                </span>
                <span
                  className={cn(
                    'text-[0.75rem] leading-4 tabular-nums',
                    selected ? 'font-semibold text-reader-accent' : 'text-reader-muted',
                  )}
                >
                  {g.map((p) => p + 1).join('–')}
                </span>
              </button>
            </SwiperSlide>
          )
        })}
      </Swiper>
      {/* pointer devices only: touch already swipes */}
      {(['prev', 'next'] as const).map((dir) => {
        const hidden = dir === 'prev' ? edge.start : edge.end
        return (
          <ToolButton
            key={dir}
            aria-label={t(dir === 'prev' ? 'thumbsPrev' : 'thumbsNext')}
            disabled={hidden}
            onClick={() => (dir === 'prev' ? swiper?.slidePrev() : swiper?.slideNext())}
            className={cn(
              'absolute top-[calc(50%-2.125rem)] z-10 bg-white/90 text-reader-ink shadow-[0_0.5rem_1rem_-0.5rem_rgba(31,56,100,0.5)] ring-1 ring-reader-ink/8 backdrop-blur-md transition-[opacity,background-color,transform] hover:bg-white disabled:opacity-0 xsm:hidden',
              // centred with top, not translate: Button's active:translate-y-px would override a
              // -translate-y-1/2 and drop the button out from under the pointer mid-click
              dir === 'prev' ? 'left-3' : 'right-3',
            )}
          >
            {dir === 'prev' ? (
              <ChevronLeft strokeWidth={ICON_STROKE} />
            ) : (
              <ChevronRight strokeWidth={ICON_STROKE} />
            )}
          </ToolButton>
        )
      })}
    </div>
  )
}

export function LoadingState({
  title,
  logo,
  cover,
  percent,
  label,
}: {
  title: string
  logo?: string
  /** profile cover, shown as the closed book while the PDF loads */
  cover?: string
  /** 0 = not started / size unknown: the bar runs indeterminate */
  percent: number
  label: string
}) {
  const t = useTranslations('Flipbook')
  const known = percent > 0
  return (
    <>
      <div
        role='progressbar'
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={known ? Math.round(percent) : undefined}
        aria-valuetext={label}
        aria-label={title}
        className='absolute-center flex w-[min(30rem,calc(100%-2rem))] flex-col items-center gap-6'
      >
        {cover ? (
          <span className='relative block animate-[reader-float_4s_ease-in-out_infinite] motion-reduce:animate-none'>
            {/* eslint-disable-next-line @next/next/no-img-element -- versioned profile asset */}
            <img
              src={cover}
              alt=''
              className='block max-h-[min(42vh,22rem)] w-auto max-w-[min(26rem,80vw)] rounded-[0.25rem_0.5rem_0.5rem_0.25rem] shadow-[0_28px_56px_-20px_rgb(20_26_38/0.45),0_2px_6px_rgb(20_26_38/0.12)]'
            />
            {/* spine and a light sweep over the cover */}
            <span className='pointer-events-none absolute inset-y-0 left-0 w-3 rounded-l-[0.25rem] bg-linear-to-r from-black/25 to-transparent' />
            <span className='pointer-events-none absolute inset-0 overflow-hidden rounded-[0.25rem_0.5rem_0.5rem_0.25rem]'>
              <span className='absolute inset-y-0 -left-1/2 w-1/2 animate-[reader-sweep_2.4s_ease-in-out_infinite] bg-linear-to-r from-transparent via-white/35 to-transparent motion-reduce:hidden' />
            </span>
          </span>
        ) : (
          <BookSkeleton />
        )}

        <div className='flex flex-col items-center gap-3'>
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- logo URL comes from document metadata
            <img
              src={logo}
              alt=''
              className='h-10 w-auto max-w-48 object-contain'
            />
          )}
          <p className='text-center text-[1.25rem] leading-7 font-semibold tracking-[-0.0125rem] text-balance'>
            {title}
          </p>
        </div>

        <div className='flex w-80 max-w-full flex-col gap-2'>
          <div className='relative h-1.5 w-full overflow-hidden rounded-full bg-reader-ink/10'>
            {known ? (
              <div
                className='h-full rounded-full bg-linear-to-r from-reader-accent/70 to-reader-accent transition-[width] duration-300 ease-out'
                style={{ width: `${Math.max(4, percent)}%` }}
              />
            ) : (
              <div className='absolute inset-y-0 w-1/3 animate-[reader-indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-reader-accent motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-40' />
            )}
          </div>
          <div className='flex items-center justify-between gap-3 text-[0.75rem] leading-4 text-reader-muted tabular-nums'>
            <span className='truncate'>{label}</span>
            {known && <span className='font-medium text-reader-ink'>{Math.round(percent)}%</span>}
          </div>
        </div>
        {/* in the column (not pinned to the bottom): a tall landscape cover never runs into it */}
        <div className='mt-2 flex items-center gap-1.5'>
          <span className='text-[0.75rem] leading-4 text-reader-muted'>{t('poweredBy')}</span>
          <Wordmark />
        </div>
      </div>
    </>
  )
}

/** Two blank pages with a shimmer, when the profile has no cover yet. */
function BookSkeleton() {
  return (
    <span
      aria-hidden
      className='flex h-[min(34vh,16rem)] gap-0.5 drop-shadow-[0_20px_32px_rgb(20_26_38/0.18)]'
    >
      {[0, 1].map((side) => (
        <span
          key={side}
          className={cn(
            'relative flex aspect-[1/1.414] h-full flex-col gap-2 overflow-hidden bg-white p-[8%]',
            side === 0 ? 'rounded-l-md' : 'rounded-r-md',
          )}
        >
          {[70, 90, 55, 85, 40].map((w, i) => (
            <span
              key={i}
              className='h-1.5 rounded-full bg-reader-ink/8'
              style={{ width: `${side ? 100 - w / 2 : w}%` }}
            />
          ))}
          <span className='absolute inset-y-0 -left-1/2 w-1/2 animate-[reader-sweep_2.4s_ease-in-out_infinite] bg-linear-to-r from-transparent via-white/70 to-transparent motion-reduce:hidden' />
        </span>
      ))}
    </span>
  )
}

export function ErrorState({
  code,
  src,
  onRetry,
}: {
  code: string
  src?: string
  onRetry: () => void
}) {
  const t = useTranslations('Flipbook')
  return (
    <div
      role='alert'
      className='absolute-center flex w-100 max-w-[calc(100%-2rem)] flex-col items-center gap-3 rounded-2xl border border-black/6 bg-white px-8 pt-8 pb-7 text-center shadow-[0_1rem_3rem_rgba(0,0,0,0.16)]'
    >
      <span className='flex-center size-14 rounded-full bg-[rgba(220,38,38,0.1)] text-[#dc2626]'>
        <FileExclamationPoint
          className='size-8'
          strokeWidth={ICON_STROKE}
        />
      </span>
      <p className='text-[1.25rem] leading-7 font-semibold tracking-[-0.0125rem]'>
        {t('errorTitle')}
      </p>
      <p className='text-[0.875rem] leading-5 text-reader-muted'>{t('errorBody')}</p>
      <div className='flex gap-3 pt-2'>
        <CtaButton onClick={onRetry}>
          <RefreshCw strokeWidth={ICON_STROKE} />
          {t('retry')}
        </CtaButton>
        {src && (
          <OutlineButton asChild>
            <a
              href={src}
              download
            >
              <Download strokeWidth={ICON_STROKE} />
              {t('downloadPdf')}
            </a>
          </OutlineButton>
        )}
      </div>
      <p className='font-(family-name:--font-reader-mono) text-[0.75rem] leading-4 font-medium text-reader-muted'>
        {t('errorCode', { code })}
      </p>
    </div>
  )
}

const bigButton =
  'h-10 gap-2 rounded-full px-4 text-[0.875rem] leading-5 font-medium transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97] [&_svg:not([class*=size-])]:size-4'

export function CtaButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(
        bigButton,
        'bg-reader-button text-white shadow-[0_0.5rem_1rem_-0.5rem_rgba(31,56,100,0.7)] hover:bg-reader-button/92',
        className,
      )}
      {...props}
    />
  )
}

export function OutlineButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant='outline'
      className={cn(
        bigButton,
        'border-0 bg-white/60 text-reader-ink ring-1 ring-reader-ink/10 hover:bg-white',
        className,
      )}
      {...props}
    />
  )
}
