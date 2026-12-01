'use client'

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'

const config = {
  views: { label: 'Lượt xem', color: 'var(--primary)' },
  visitors: { label: 'Người xem duy nhất', color: '#10b981' },
} satisfies ChartConfig

const short = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`
const full = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

export function ViewsLegend() {
  return (
    <div className='flex items-center gap-4 text-[0.75rem] text-muted-foreground'>
      {Object.values(config).map((c) => (
        <span
          key={c.label}
          className='flex items-center gap-1.5'
        >
          <span
            className='size-2.5 rounded-[2px]'
            style={{ background: c.color }}
          />
          {c.label}
        </span>
      ))}
    </div>
  )
}

/** Figma 03/09 area chart: views over visitors, both gradient-filled. */
export function ViewsChart({
  data,
  className = 'h-62',
}: {
  data: { day: string; views: number; visitors: number }[]
  className?: string
}) {
  return (
    <ChartContainer
      config={config}
      className={`aspect-auto w-full ${className}`}
    >
      <AreaChart
        data={data}
        margin={{ left: -12, right: 4, top: 8 }}
      >
        <defs>
          {(['views', 'visitors'] as const).map((k) => (
            <linearGradient
              key={k}
              id={`fill-${k}`}
              x1='0'
              y1='0'
              x2='0'
              y2='1'
            >
              <stop
                offset='5%'
                stopColor={`var(--color-${k})`}
                stopOpacity={0.45}
              />
              <stop
                offset='95%'
                stopColor={`var(--color-${k})`}
                stopOpacity={0.05}
              />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey='day'
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={28}
          tickFormatter={short}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={44}
          allowDecimals={false}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator='dot'
              labelFormatter={(v) => full(String(v))}
            />
          }
        />
        <Area
          dataKey='views'
          type='natural'
          fill='url(#fill-views)'
          stroke='var(--color-views)'
          strokeWidth={2}
        />
        <Area
          dataKey='visitors'
          type='natural'
          fill='url(#fill-visitors)'
          stroke='var(--color-visitors)'
          strokeWidth={2}
        />
      </AreaChart>
    </ChartContainer>
  )
}
