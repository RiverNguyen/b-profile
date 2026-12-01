import { type LucideIcon, TrendingDown, TrendingUp } from 'lucide-react'

import { cn } from '@/lib/utils'

export const nf = new Intl.NumberFormat('vi-VN')
export const pct = (n: number, digits = 1) =>
  `${n > 0 ? '+' : ''}${n.toFixed(digits).replace(/\.0$/, '').replace('.', ',')}%`

/**
 * One tint per KPI. `navy` is the filled hero card; the others are white cards washed with
 * their color, a solid icon dot and a matching pill.
 */
const TONES = {
  navy: {
    shell: 'border-slate-200 bg-slate-100/80 dark:border-white/10 dark:bg-white/5',
    card: 'border-transparent bg-linear-to-br from-[#1e4a80] to-[#0b2747] text-white shadow-[0_10px_30px_-12px_rgb(11_39_71/0.6)]',
    dot: 'bg-white/12 text-white ring-1 ring-white/20',
    pill: 'bg-white/12 text-white',
    muted: 'text-white/65',
  },
  blue: {
    shell: 'border-sky-200/80 bg-sky-50/80 dark:border-sky-400/20 dark:bg-sky-400/5',
    card: 'border-sky-100 bg-linear-to-br from-sky-50 to-white dark:border-sky-400/15 dark:from-sky-400/10 dark:to-card',
    dot: 'bg-sky-500 text-white',
    pill: 'bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300',
    muted: 'text-muted-foreground',
  },
  emerald: {
    shell:
      'border-emerald-200/80 bg-emerald-50/80 dark:border-emerald-400/20 dark:bg-emerald-400/5',
    card: 'border-emerald-100 bg-linear-to-br from-emerald-50 to-white dark:border-emerald-400/15 dark:from-emerald-400/10 dark:to-card',
    dot: 'bg-emerald-500 text-white',
    pill: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
    muted: 'text-muted-foreground',
  },
  violet: {
    shell: 'border-violet-200/80 bg-violet-50/80 dark:border-violet-400/20 dark:bg-violet-400/5',
    card: 'border-violet-100 bg-linear-to-br from-violet-50 to-white dark:border-violet-400/15 dark:from-violet-400/10 dark:to-card',
    dot: 'bg-violet-500 text-white',
    pill: 'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300',
    muted: 'text-muted-foreground',
  },
  amber: {
    shell: 'border-amber-200/80 bg-amber-50/80 dark:border-amber-400/20 dark:bg-amber-400/5',
    card: 'border-amber-100 bg-linear-to-br from-amber-50 to-white dark:border-amber-400/15 dark:from-amber-400/10 dark:to-card',
    dot: 'bg-amber-500 text-white',
    pill: 'bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300',
    muted: 'text-muted-foreground',
  },
} as const
export type Tone = keyof typeof TONES

/** Figma 03/09 KPI card, restyled as a tinted double-bezel tile. */
export function StatCard({
  label,
  value,
  badge,
  up,
  headline,
  note,
  icon: Icon,
  tone = 'blue',
}: {
  label: string
  value: string
  /** e.g. "+18,4%"; omitted when there is nothing to compare with */
  badge?: string | null
  up?: boolean
  headline: string
  note: string
  icon?: LucideIcon
  tone?: Tone
}) {
  const Trend = up === false ? TrendingDown : TrendingUp
  const t = TONES[tone]
  const filled = tone === 'navy'
  return (
    <div className={cn('rounded-[1.375rem] border p-1.5', t.shell)}>
      <div
        className={cn(
          'relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border p-5',
          t.card,
        )}
      >
        {/* large faint glyph in the corner */}
        {Icon && (
          <Icon
            aria-hidden
            strokeWidth={1.25}
            className={cn(
              'pointer-events-none absolute -right-3 -bottom-4 size-24',
              filled ? 'text-white/6' : 'text-foreground/5',
            )}
          />
        )}
        <div className='flex items-start justify-between gap-3'>
          <p className={cn('font-medium', filled ? 'text-white/80' : 'text-foreground/80')}>
            {label}
          </p>
          {Icon && (
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4.5',
                t.dot,
              )}
            >
              <Icon />
            </span>
          )}
        </div>
        <div className='flex flex-wrap items-baseline gap-2'>
          <p className='text-[2rem] leading-none font-bold tracking-tight tabular-nums'>{value}</p>
          {badge && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.75rem] font-semibold tabular-nums [&_svg]:size-3.5',
                filled
                  ? 'bg-white/12 text-white'
                  : up === false
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
              )}
            >
              <Trend />
              {badge}
            </span>
          )}
        </div>
        <div className='relative mt-auto grid justify-items-start gap-1.5'>
          <span
            className={cn(
              'rounded-md px-2 py-0.5 text-[0.8125rem] font-medium',
              // a falling metric reads red whatever the card tint
              up === false && !filled
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-300'
                : t.pill,
            )}
          >
            {headline}
          </span>
          <p className={cn('text-[0.8125rem]', t.muted)}>{note}</p>
        </div>
      </div>
    </div>
  )
}
