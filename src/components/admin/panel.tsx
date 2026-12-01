import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

/** Solid icon dots, one hue per section (same family as the KPI tiles). */
const TINTS = {
  sky: 'bg-sky-500 text-white',
  rose: 'bg-rose-500 text-white',
  violet: 'bg-violet-500 text-white',
  emerald: 'bg-emerald-500 text-white',
  amber: 'bg-amber-500 text-white',
  navy: 'bg-[#1f3864] text-white dark:bg-[#7997d8] dark:text-zinc-950',
} as const

/**
 * Admin section: a tinted outer bezel around a white panel, with an icon dot, title and
 * description in the header. The double border matches the dashboard tiles.
 */
export function Panel({
  id,
  icon: Icon,
  tint = 'sky',
  title,
  description,
  action,
  className,
  contentClassName,
  children,
}: {
  id?: string
  icon?: LucideIcon
  tint?: keyof typeof TINTS
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  contentClassName?: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      // clears the sticky top bar and section tabs when jumped to
      className={cn(
        'scroll-mt-32 rounded-[1.375rem] border bg-slate-100/70 p-1.5 dark:bg-white/[0.03]',
        className,
      )}
    >
      <div className='h-full rounded-2xl bg-card shadow-[0_1px_2px_rgb(15_42_74/0.06)] ring-1 ring-slate-200/80 dark:ring-white/10'>
        <header className='flex items-start gap-3 border-b px-5 py-4'>
          {Icon && (
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4',
                TINTS[tint],
              )}
            >
              <Icon />
            </span>
          )}
          <div className='grid min-w-0 flex-1 gap-0.5'>
            <h3 className='text-[1rem] leading-6 font-semibold'>{title}</h3>
            {description && <p className='text-[0.8125rem] text-muted-foreground'>{description}</p>}
          </div>
          {action}
        </header>
        <div className={cn('p-5', contentClassName)}>{children}</div>
      </div>
    </section>
  )
}
