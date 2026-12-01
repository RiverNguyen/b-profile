'use client'

import { CalendarDays, ChevronDown, LoaderCircle } from 'lucide-react'
import { useQueryState } from 'nuqs'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { RANGES, type RangeDays } from '@/lib/admin/ranges'
import { rangeParser } from '@/lib/admin/search-params'

export const RANGE_LABEL: Record<RangeDays, string> = {
  7: '7 ngày qua',
  30: '30 ngày qua',
  90: '3 tháng qua',
}

/**
 * `?days=` via nuqs: a shallow URL update (no server round trip); the views refetch through SWR.
 * 30 is the default and is dropped from the URL.
 */
function useDays() {
  return useQueryState('days', rangeParser.withOptions({ scroll: false, history: 'push' }))
}
const toDays = (v: string) =>
  (RANGES as readonly number[]).includes(Number(v)) ? (Number(v) as RangeDays) : null

/** Header "30 ngày qua" picker (Figma 03/09). */
export function RangeSelect({ className, pending }: { className?: string; pending?: boolean }) {
  const [days, setDays] = useDays()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='outline'
          size='lg'
          className={className}
        >
          {pending ? <LoaderCircle className='animate-spin' /> : <CalendarDays />}
          {RANGE_LABEL[days]}
          <ChevronDown className='opacity-60' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuRadioGroup
          value={String(days)}
          onValueChange={(v) => void setDays(toDays(v))}
        >
          {RANGES.map((d) => (
            <DropdownMenuRadioItem
              key={d}
              value={String(d)}
            >
              {RANGE_LABEL[d]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** In-card "3 tháng · 30 ngày · 7 ngày" toggle (Figma 03 chart). */
export function RangeToggle() {
  const [days, setDays] = useDays()
  return (
    <ToggleGroup
      type='single'
      variant='outline'
      value={String(days)}
      onValueChange={(v) => v && void setDays(toDays(v))}
      aria-label='Khoảng thời gian'
      className='max-sm:hidden'
    >
      {([90, 30, 7] as const).map((d) => (
        <ToggleGroupItem
          key={d}
          value={String(d)}
          className='px-3'
        >
          {d === 90 ? '3 tháng' : `${d} ngày`}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
