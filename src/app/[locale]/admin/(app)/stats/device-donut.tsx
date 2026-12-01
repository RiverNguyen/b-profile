'use client'

import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { Cell, Pie, PieChart } from 'recharts'

import { type ChartConfig, ChartContainer } from '@/components/ui/chart'

const DEVICES = {
  desktop: { label: 'Máy tính', icon: Monitor, color: 'var(--primary)' },
  mobile: { label: 'Điện thoại', icon: Smartphone, color: '#0d9488' },
  tablet: { label: 'Máy tính bảng', icon: Tablet, color: '#134e4a' },
} as const
type Device = keyof typeof DEVICES

const config = Object.fromEntries(
  Object.entries(DEVICES).map(([k, v]) => [k, { label: v.label, color: v.color }]),
) satisfies ChartConfig

/** Figma 09 "Thiết bị": donut by unique viewers, total in the middle, legend with %. */
export function DeviceDonut({
  data,
  total,
}: {
  data: { device: string; visitors: number }[]
  total: number
}) {
  const rows = (Object.keys(DEVICES) as Device[]).map((d) => ({
    device: d,
    visitors: data.find((x) => x.device === d)?.visitors ?? 0,
  }))
  const sum = rows.reduce((n, r) => n + r.visitors, 0)

  return (
    <div className='grid gap-6'>
      <div className='relative mx-auto size-44'>
        <ChartContainer
          config={config}
          className='size-full'
        >
          <PieChart>
            <Pie
              data={sum ? rows : [{ device: 'none', visitors: 1 }]}
              dataKey='visitors'
              nameKey='device'
              innerRadius='68%'
              outerRadius='100%'
              strokeWidth={2}
              isAnimationActive={false}
            >
              {(sum ? rows : [{ device: 'none' }]).map((r) => (
                <Cell
                  key={r.device}
                  fill={r.device in DEVICES ? DEVICES[r.device as Device].color : 'var(--muted)'}
                />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center'>
          <span className='text-[1.5rem] font-semibold tabular-nums'>
            {new Intl.NumberFormat('vi-VN').format(total)}
          </span>
          <span className='text-[0.75rem] text-muted-foreground'>người xem</span>
        </div>
      </div>
      <ul className='grid gap-3'>
        {rows.map((r) => {
          const meta = DEVICES[r.device]
          return (
            <li
              key={r.device}
              className='flex items-center gap-2'
            >
              <span
                className='size-2.5 rounded-[2px]'
                style={{ background: meta.color }}
              />
              <meta.icon className='size-4 text-muted-foreground' />
              <span className='flex-1'>{meta.label}</span>
              <span className='font-medium tabular-nums'>
                {sum ? Math.round((r.visitors / sum) * 100) : 0}%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
