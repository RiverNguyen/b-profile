'use client'

import {
  ChevronRight,
  CircleCheck,
  Download,
  Eye,
  FileDown,
  FileText,
  FolderOpen,
  ImageIcon,
  Library,
  Share2,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useQueryState } from 'nuqs'
import useSWR from 'swr'

import { RANGE_LABEL, RangeSelect, RangeToggle } from '@/components/admin/range-select'
import { nf, pct, StatCard } from '@/components/admin/stat-card'
import { ViewsChart, ViewsLegend } from '@/components/admin/views-chart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { fetcher, type Json } from '@/lib/admin/fetcher'
import { assetUrl, formatBytes, STATUS_LABEL, STORAGE_QUOTA_BYTES } from '@/lib/admin/profile'
import { overviewUrl, rangeParser } from '@/lib/admin/search-params'
import type { Overview } from '@/lib/server/analytics'
import { cn } from '@/lib/utils'

const SHARE_LABEL: Record<string, string> = { system: 'Chia sẻ hệ thống', copy: 'Sao chép link' }

const ago = (d: string) => {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000)
  if (m < 60) return `${Math.max(1, m)} phút trước`
  if (m < 60 * 24) return `${Math.round(m / 60)} giờ trước`
  return m < 60 * 48 ? 'Hôm qua' : `${Math.round(m / 1440)} ngày trước`
}
const dmy = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

/** Figma 03 · Tổng quan. The range lives in the URL (nuqs); the data comes from /api/admin/overview (SWR). */
export function OverviewView({ greeting }: { greeting: string }) {
  const [days] = useQueryState('days', rangeParser)
  const { data, error, isLoading } = useSWR<Json<Overview>>(overviewUrl(days), fetcher, {
    keepPreviousData: true, // keep the old numbers on screen (dimmed) while the new range loads
  })
  if (!data) return <OverviewError message={error?.message} />
  const o = data
  const { kpi } = o
  const maxTop = Math.max(1, ...o.topProfiles.map((p) => p.views))
  // everything in the R2 bucket, the figure Cloudflare bills
  const used = o.storage.total.bytes

  return (
    <div
      aria-busy={isLoading}
      className='flex flex-1 flex-col gap-6 p-4 lg:p-8'
    >
      <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-4'>
        <div className='grid justify-items-start gap-3'>
          <span className='rounded-full border bg-card px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.16em] text-foreground/80 uppercase'>
            {RANGE_LABEL[days]}
          </span>
          <h2 className='text-[2rem] leading-tight font-bold tracking-tight sm:text-[2.25rem]'>
            {greeting}
          </h2>
          <p className='text-muted-foreground'>
            {kpi.profiles.total} hồ sơ · {nf.format(kpi.views.value)} lượt xem · {formatBytes(used)}{' '}
            lưu trữ
          </p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <RangeSelect
            className='rounded-full bg-card'
            pending={isLoading}
          />
          <Button
            size='lg'
            asChild
            className='rounded-full pr-1.5 pl-4 shadow-[0_6px_16px_-6px_rgb(2_121_193/0.6)]'
          >
            <a href={`/api/admin/report?days=${days}`}>
              Xuất báo cáo
              <span className='flex size-6 items-center justify-center rounded-full bg-white/20'>
                <Download />
              </span>
            </a>
          </Button>
        </div>
      </div>

      {error && (
        <p className='rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive'>
          {error.message} Đang hiển thị số liệu cũ.
        </p>
      )}

      <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-4', isLoading && LOADING)}>
        <StatCard
          icon={Library}
          tone='navy'
          label='Tổng hồ sơ'
          value={nf.format(kpi.profiles.total)}
          badge={kpi.profiles.created ? `+${kpi.profiles.created}` : null}
          up
          headline={`${kpi.profiles.PUBLISHED} đã xuất bản`}
          note={`${kpi.profiles.DRAFT} bản nháp · ${kpi.profiles.HIDDEN} đang ẩn`}
        />
        <StatCard
          icon={Eye}
          tone='blue'
          label='Lượt xem'
          value={nf.format(kpi.views.value)}
          badge={kpi.views.delta === null ? null : pct(kpi.views.delta)}
          up={kpi.views.delta === null ? undefined : kpi.views.delta >= 0}
          headline={
            kpi.views.delta === null
              ? 'Chưa có kỳ trước để so sánh'
              : `${kpi.views.delta >= 0 ? 'Tăng' : 'Giảm'} so với ${days} ngày trước`
          }
          note='Tính theo phiên mở hồ sơ'
        />
        <StatCard
          icon={FileDown}
          tone='emerald'
          label='Lượt tải PDF'
          value={nf.format(kpi.downloads.value)}
          badge={kpi.downloads.delta === null ? null : pct(kpi.downloads.delta)}
          up={kpi.downloads.delta === null ? undefined : kpi.downloads.delta >= 0}
          headline={
            kpi.downloads.delta === null
              ? 'Chưa có kỳ trước để so sánh'
              : kpi.downloads.delta >= 0
                ? 'Ổn định'
                : 'Giảm'
          }
          note='Chỉ hồ sơ bật “Cho phép tải xuống”'
        />
        <StatCard
          icon={Share2}
          tone='violet'
          label='Lượt chia sẻ'
          value={nf.format(kpi.shares.value)}
          badge={kpi.shares.delta === null ? null : pct(kpi.shares.delta)}
          up={kpi.shares.delta === null ? undefined : kpi.shares.delta >= 0}
          headline={
            kpi.shares.top
              ? `${SHARE_LABEL[kpi.shares.top.detail] ?? kpi.shares.top.detail} chiếm ${Math.round(kpi.shares.top.pct)}%`
              : 'Chưa có lượt chia sẻ'
          }
          note='Sao chép link · chia sẻ hệ thống'
        />
      </div>

      <div className={cn(isLoading && LOADING)}>
        <Shell>
          <Card className={panel}>
            <CardHeader>
              <CardTitle className='text-[1rem]'>Lượt xem theo thời gian</CardTitle>
              <CardDescription>
                Tất cả hồ sơ · {dmy(o.series[0]!.day)} đến {dmy(o.series.at(-1)!.day)}
              </CardDescription>
              <CardAction className='flex items-center gap-4'>
                <ViewsLegend />
                <RangeToggle />
              </CardAction>
            </CardHeader>
            <CardContent>
              <ViewsChart data={o.series} />
            </CardContent>
          </Card>
        </Shell>
      </div>

      <div className={cn('grid gap-4 lg:grid-cols-[1fr_1fr_0.8fr]', isLoading && LOADING)}>
        <Shell>
          <Card className={panel}>
            <CardHeader>
              <CardTitle className='text-[1rem]'>Hồ sơ xem nhiều</CardTitle>
              <CardDescription>{days} ngày qua</CardDescription>
              <CardAction>
                <Button
                  variant='ghost'
                  asChild
                >
                  <Link href='/admin/profiles?sort=views&dir=desc'>
                    <ChevronRight />
                    Xem tất cả
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className='grid gap-4'>
              {o.topProfiles.length === 0 && (
                <Empty
                  icon={Eye}
                  text='Chưa có lượt xem nào trong kỳ này.'
                />
              )}
              {o.topProfiles.map((p, i) => (
                <Link
                  key={p.id}
                  href={`/admin/stats?profile=${p.id}`}
                  className='-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60'
                >
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-semibold tabular-nums',
                      RANK[i] ?? 'bg-muted text-muted-foreground',
                    )}
                  >
                    {i + 1}
                  </span>
                  <Cover
                    id={p.id}
                    has={!!p.coverKey}
                    v={p.updatedAt}
                  />
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate font-medium'>{p.title}</span>
                    <span className='text-[0.75rem] text-muted-foreground'>
                      {p.pageCount} trang · {STATUS_LABEL[p.status]}
                    </span>
                  </span>
                  <span className='h-2 w-28 shrink-0 overflow-hidden rounded-full bg-primary/10 max-sm:hidden'>
                    <span
                      className='block h-full rounded-full bg-linear-to-r from-[#1f3864] to-primary dark:from-primary dark:to-[#a9bce6]'
                      style={{ width: `${(p.views / maxTop) * 100}%` }}
                    />
                  </span>
                  <span className='w-12 text-right font-medium tabular-nums'>
                    {nf.format(p.views)}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </Shell>

        <Shell>
          <Card className={panel}>
            <CardHeader>
              <CardTitle className='text-[1rem]'>Tải lên gần đây</CardTitle>
              <CardDescription>PDF và hình ảnh</CardDescription>
              <CardAction>
                <Button
                  variant='ghost'
                  asChild
                >
                  <Link href='/admin/files'>
                    <ChevronRight />
                    Thư viện file
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className='grid gap-4'>
              {o.recent.length === 0 && (
                <Empty
                  icon={FileText}
                  text='Chưa có tệp nào.'
                />
              )}
              {o.recent.map((f) => (
                <Link
                  key={f.id}
                  href={`/admin/profiles/${f.id}`}
                  className='-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60'
                >
                  <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400'>
                    <FileText className='size-4' />
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate font-medium'>{f.pdfName}</span>
                    <span className='text-[0.75rem] text-muted-foreground'>
                      {f.pageCount} trang · {formatBytes(f.pdfSize)} · {ago(f.createdAt)}
                    </span>
                  </span>
                  <Badge
                    variant='outline'
                    className='gap-1 border-transparent bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  >
                    <CircleCheck />
                    Đã xử lý
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </Shell>

        <Shell>
          <Card className={panel}>
            <CardHeader>
              <CardTitle className='text-[1rem]'>Dung lượng</CardTitle>
              <CardDescription>Hạn mức {formatBytes(STORAGE_QUOTA_BYTES)}</CardDescription>
            </CardHeader>
            <CardContent className='grid gap-4'>
              <p>
                <span className='text-[1.5rem] font-semibold tabular-nums'>
                  {formatBytes(used)}
                </span>{' '}
                <span className='text-muted-foreground'>
                  / {formatBytes(STORAGE_QUOTA_BYTES)} đã dùng
                </span>
              </p>
              <div className='flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted'>
                <span
                  className='min-w-1 rounded-full bg-primary'
                  style={{ width: `${(o.storage.pdf.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
                />
                <span
                  className='min-w-1 rounded-full bg-emerald-500'
                  style={{ width: `${(o.storage.image.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
                />
                <span
                  className='min-w-1 rounded-full bg-violet-500'
                  style={{ width: `${(o.storage.pages.bytes / STORAGE_QUOTA_BYTES) * 100}%` }}
                />
              </div>
              <ul className='grid gap-2.5'>
                <Usage
                  color='bg-primary'
                  label='PDF hồ sơ'
                  {...o.storage.pdf}
                />
                <Usage
                  color='bg-emerald-500'
                  label='Ảnh bìa & logo'
                  {...o.storage.image}
                />
                <Usage
                  color='bg-violet-500'
                  label='Ảnh trang (xem nhanh)'
                  {...o.storage.pages}
                />
              </ul>
              <Button
                variant='outline'
                size='lg'
                asChild
              >
                <Link href='/admin/files'>
                  <FolderOpen />
                  Mở Thư viện file
                </Link>
              </Button>
            </CardContent>
          </Card>
        </Shell>
      </div>
    </div>
  )
}

function Cover({ id, has, v }: { id: string; has: boolean; v: string }) {
  return (
    <span className='relative flex h-9 w-6.5 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border bg-muted'>
      {has ? (
        <Image
          src={assetUrl(id, 'cover', v)}
          alt=''
          fill
          sizes='26px'
          unoptimized
          className='object-cover object-top'
        />
      ) : (
        <ImageIcon className='size-3 text-muted-foreground' />
      )}
    </span>
  )
}

function Usage({
  color,
  label,
  bytes,
  count,
}: {
  color: string
  label: string
  bytes: number
  count: number
}) {
  return (
    <li className='flex items-center gap-2'>
      <span className={cn('size-2.5 rounded-full', color)} />
      <span className='flex-1'>{label}</span>
      <span className='text-muted-foreground tabular-nums'>
        {formatBytes(bytes)} · {count} tệp
      </span>
    </li>
  )
}

/** rank chips: the top three step down from the primary cyan */
const RANK = [
  'bg-primary text-primary-foreground',
  'bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300',
  'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200',
]

function Empty({ icon: Icon, text }: { icon: typeof Eye; text: string }) {
  return (
    <div className='flex flex-col items-center gap-2 rounded-lg border border-dashed py-8 text-center text-muted-foreground'>
      <Icon className='size-5' />
      <p>{text}</p>
    </div>
  )
}

/** outer tinted bezel around a white panel (double-border look shared with the KPI tiles) */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className='rounded-[1.375rem] border bg-slate-100/70 p-1.5 dark:bg-white/[0.03]'>
      {children}
    </div>
  )
}
const panel =
  'h-full rounded-2xl border-0 shadow-[0_1px_2px_rgb(15_42_74/0.06)] ring-1 ring-slate-200/80 dark:ring-white/10'

const LOADING = 'pointer-events-none animate-pulse opacity-60 transition-opacity'

/** first load failed (nothing cached to fall back on) */
function OverviewError({ message }: { message?: string }) {
  return (
    <div className='flex flex-1 items-center justify-center p-8 text-muted-foreground'>
      {message ?? 'Đang tải…'}
    </div>
  )
}
