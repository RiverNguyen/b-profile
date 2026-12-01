'use client'

import {
  BookCheck,
  Clock,
  Download,
  Eye,
  FileText,
  Globe,
  Link2,
  Mail,
  MessageCircle,
  QrCode,
  Search,
  Users,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useQueryState } from 'nuqs'
import useSWR from 'swr'

import { DeviceDonut } from '@/app/[locale]/admin/(app)/stats/device-donut'
import { ProfilePicker } from '@/app/[locale]/admin/(app)/stats/profile-picker'
import { RangeSelect } from '@/components/admin/range-select'
import { nf, pct, StatCard } from '@/components/admin/stat-card'
import { ViewsChart, ViewsLegend } from '@/components/admin/views-chart'
import { CategoryBreakdownChart } from '@/components/category-breakdown-chart'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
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
import { assetUrl, displayUrl } from '@/lib/admin/profile'
import { rangeParser, statsUrl } from '@/lib/admin/search-params'
import type { ProfileStats } from '@/lib/server/analytics'
import { cn } from '@/lib/utils'

const SOURCE: Record<string, { label: string; icon: React.ElementType }> = {
  qr: { label: 'Mã QR (in ấn)', icon: QrCode },
  zalo: { label: 'Zalo', icon: MessageCircle },
  email: { label: 'Email', icon: Mail },
  facebook: { label: 'Facebook', icon: Globe },
  google: { label: 'Google', icon: Search },
  direct: { label: 'Trực tiếp', icon: Link2 },
  other: { label: 'Khác', icon: Link2 },
}
const CONTACT: Record<string, string> = {
  phone: 'Gọi',
  email: 'Email',
  zalo: 'Zalo',
  website: 'Website',
}
const SHARE: Record<string, string> = { copy: 'Sao chép link', system: 'Chia sẻ hệ thống' }

const mmss = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`
const dmy = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

/**
 * Figma 09 · Thống kê. Profile and range live in the URL (nuqs); the numbers come from
 * /api/admin/stats (SWR). `defaultId` is the most viewed profile, used when the URL names none.
 */
export function StatsView({
  profiles,
  defaultId,
}: {
  profiles: { id: string; title: string }[]
  defaultId: string
}) {
  const [days] = useQueryState('days', rangeParser)
  const [profileParam] = useQueryState('profile')
  const id = profiles.some((p) => p.id === profileParam) ? profileParam! : defaultId
  const { data, error, isLoading } = useSWR<Json<ProfileStats>>(statsUrl(id, days), fetcher, {
    keepPreviousData: true,
  })
  if (!data)
    return (
      <div className='flex flex-1 items-center justify-center p-8 text-muted-foreground'>
        {error?.message ?? 'Đang tải…'}
      </div>
    )
  const s = data
  const { kpi, profile } = s
  const maxPage = Math.max(1, ...s.pages.map((p) => p.views))
  const sourceTotal = s.sources.reduce((n, x) => n + x.views, 0)
  const ev = (type: string) => s.events.filter((e) => e.type === type)
  const sum = (list: { count: number }[]) => list.reduce((n, e) => n + e.count, 0)
  const parts = (list: { detail: string; count: number }[], labels: Record<string, string>) =>
    list
      .sort((a, b) => b.count - a.count)
      .map((e) => `${labels[e.detail] ?? e.detail} ${e.count}`)
      .join(' · ')

  return (
    <div
      aria-busy={isLoading}
      className='flex flex-1 flex-col gap-6 p-4 lg:p-6'
    >
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href='/admin/stats'>Thống kê</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className='max-w-72 truncate'>{profile.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className='flex flex-wrap items-center gap-4'>
        <span className='relative flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-sm border bg-muted'>
          {profile.coverKey ? (
            <Image
              src={assetUrl(profile.id, 'cover', profile.updatedAt)}
              alt=''
              fill
              sizes='36px'
              unoptimized
              className='object-cover object-top'
            />
          ) : (
            <FileText className='size-4 text-muted-foreground' />
          )}
        </span>
        <div className='min-w-0 flex-1'>
          <h2 className='truncate text-[1.5rem] leading-8 font-semibold tracking-tight'>
            {profile.title}
          </h2>
          <p className='mt-0.5 truncate text-muted-foreground'>
            {displayUrl(profile.slug)} · {profile.pageCount} trang
          </p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <ProfilePicker
            profiles={profiles}
            value={id}
          />
          <RangeSelect pending={isLoading} />
          <Button
            variant='outline'
            size='lg'
            asChild
          >
            <a href={`/api/admin/report?days=${days}&profile=${profile.id}`}>
              <Download />
              Xuất CSV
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
          note={`${dmy(s.series[0]!.day)} đến ${dmy(s.series.at(-1)!.day)}`}
        />
        <StatCard
          icon={Users}
          tone='emerald'
          label='Người xem duy nhất'
          value={nf.format(kpi.visitors.value)}
          badge={kpi.visitors.delta === null ? null : pct(kpi.visitors.delta)}
          up={kpi.visitors.delta === null ? undefined : kpi.visitors.delta >= 0}
          headline={`${Math.round(kpi.visitors.newPct)}% là người xem mới`}
          note='Theo trình duyệt (cookie ẩn danh)'
        />
        <StatCard
          icon={Clock}
          tone='violet'
          label='Thời gian xem TB'
          value={mmss(kpi.duration.value)}
          badge={
            kpi.duration.diff === null
              ? null
              : `${kpi.duration.diff >= 0 ? '+' : '−'}${Math.round(Math.abs(kpi.duration.diff))} giây`
          }
          up={kpi.duration.diff === null ? undefined : kpi.duration.diff >= 0}
          headline={`Đọc trung bình ${kpi.duration.avgPages.toFixed(1).replace('.', ',')} trang`}
          note='phút:giây · trên mỗi phiên'
        />
        <StatCard
          icon={BookCheck}
          tone='amber'
          label='Xem hết hồ sơ'
          value={`${Math.round(kpi.completion.value)}%`}
          badge={kpi.completion.diff === null ? null : pct(kpi.completion.diff)}
          up={kpi.completion.diff === null ? undefined : kpi.completion.diff >= 0}
          headline={
            kpi.completion.diff === null
              ? 'Tỷ lệ mở tới trang cuối'
              : kpi.completion.diff >= 0
                ? 'Tăng'
                : 'Giảm'
          }
          note={`Mở tới trang ${profile.pageCount}`}
        />
      </div>

      <Card className={cn('shadow-xs', isLoading && LOADING)}>
        <CardHeader>
          <CardTitle className='text-[1rem]'>Lượt xem theo ngày</CardTitle>
          <CardDescription>
            {profile.title} · {dmy(s.series[0]!.day)} đến {dmy(s.series.at(-1)!.day)}
          </CardDescription>
          <CardAction>
            <ViewsLegend />
          </CardAction>
        </CardHeader>
        <CardContent>
          <ViewsChart data={s.series} />
        </CardContent>
      </Card>

      <div className={cn('grid gap-4 lg:grid-cols-[1fr_24rem]', isLoading && LOADING)}>
        <Card className='shadow-xs'>
          <CardHeader>
            <CardTitle className='text-[1rem]'>Trang được xem nhiều nhất</CardTitle>
            <CardDescription>
              Lượt xem theo trang · cột phải là thời gian xem trung bình
            </CardDescription>
            <CardAction className='flex gap-6 text-[0.75rem] text-muted-foreground'>
              <span>Lượt xem</span>
              <span>TB</span>
            </CardAction>
          </CardHeader>
          <CardContent className='grid gap-2'>
            {s.pages.length === 0 && (
              <p className='text-muted-foreground'>Chưa có lượt xem trong kỳ này.</p>
            )}
            {s.pages.map((p) => (
              <div
                key={p.page}
                className='grid grid-cols-[9rem_1fr_3rem_2.5rem] items-center gap-3'
              >
                <span className='truncate'>Trang {p.page}</span>
                <span className='h-5 overflow-hidden rounded-sm'>
                  <span
                    className='block h-full rounded-sm bg-primary/60 first:bg-primary'
                    style={{ width: `${(p.views / maxPage) * 100}%` }}
                  />
                </span>
                <span className='text-right font-medium tabular-nums'>{nf.format(p.views)}</span>
                <span className='text-right text-muted-foreground tabular-nums'>
                  {mmss(p.avgSec)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className='shadow-xs'>
          <CardHeader>
            <CardTitle className='text-[1rem]'>Thiết bị</CardTitle>
            <CardDescription>Theo người xem duy nhất</CardDescription>
          </CardHeader>
          <CardContent>
            <DeviceDonut
              data={s.devices}
              total={kpi.visitors.value}
            />
          </CardContent>
        </Card>
      </div>

      <div className={cn('grid gap-4 lg:grid-cols-[1fr_24rem]', isLoading && LOADING)}>
        <Card className='shadow-xs'>
          <CardHeader>
            <CardTitle className='text-[1rem]'>Nguồn truy cập</CardTitle>
            <CardDescription>Tham số ?src= trên link chia sẻ và referrer</CardDescription>
          </CardHeader>
          <CardContent className='grid gap-6'>
            {s.sources.length > 0 && (
              <CategoryBreakdownChart
                title='Lượt xem theo nguồn'
                expensesLabel='Lượt xem'
                locale='vi-VN'
                currency={null}
                ofLabel='trên tổng'
                categories={s.sources.map((x) => ({
                  key: x.source,
                  label: (SOURCE[x.source] ?? SOURCE.other!).label,
                  amount: x.views,
                }))}
                // already inside a shadcn Card: drop the chart's own card chrome
                className='rounded-none bg-transparent p-0'
              />
            )}
            <div>
              <div className='grid grid-cols-[minmax(8rem,12rem)_1fr_5rem] gap-x-4 border-b pb-2 text-muted-foreground'>
                <span>Nguồn</span>
                <span>Tỷ lệ</span>
                <span className='text-right'>Lượt xem</span>
              </div>
              {s.sources.length === 0 && (
                <p className='py-3 text-muted-foreground'>Chưa có lượt xem trong kỳ này.</p>
              )}
              {s.sources.map((x) => {
                const meta = SOURCE[x.source] ?? SOURCE.other!
                const share = sourceTotal ? (x.views / sourceTotal) * 100 : 0
                return (
                  <div
                    key={x.source}
                    className='grid grid-cols-[minmax(8rem,12rem)_1fr_5rem] items-center gap-x-4 border-b py-3 last:border-0'
                  >
                    <span className='flex items-center gap-2'>
                      <meta.icon className='size-4 text-muted-foreground' />
                      {meta.label}
                    </span>
                    <span className='flex items-center gap-3'>
                      <span className='h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15'>
                        <span
                          className='block h-full rounded-full bg-primary'
                          style={{ width: `${share}%` }}
                        />
                      </span>
                      <span className='w-10 text-[0.75rem] text-muted-foreground tabular-nums'>
                        {Math.round(share)}%
                      </span>
                    </span>
                    <span className='text-right tabular-nums'>{nf.format(x.views)}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card className='shadow-xs'>
          <CardHeader>
            <CardTitle className='text-[1rem]'>Hành động người xem</CardTitle>
          </CardHeader>
          <CardContent className='grid divide-y'>
            <Action
              icon={MessageCircle}
              title='Bấm “Liên hệ”'
              note={parts(ev('contact'), CONTACT) || 'Chưa có lượt bấm'}
              value={sum(ev('contact'))}
            />
            <Action
              icon={Link2}
              title='Chia sẻ lại'
              note={parts(ev('share'), SHARE) || 'Chưa có lượt chia sẻ'}
              value={sum(ev('share'))}
            />
            <Action
              icon={Download}
              title='Tải PDF'
              note={
                profile.allowDownload
                  ? 'Bấm nút Tải xuống trên trang xem'
                  : 'Đang tắt cho hồ sơ này'
              }
              value={profile.allowDownload ? sum(ev('download')) : null}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Action({
  icon: Icon,
  title,
  note,
  value,
}: {
  icon: React.ElementType
  title: string
  note: string
  value: number | null
}) {
  return (
    <div className='flex items-center gap-3 py-4 first:pt-0 last:pb-0'>
      <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-muted'>
        <Icon className='size-4' />
      </span>
      <span className='min-w-0 flex-1'>
        <span className='block font-medium'>{title}</span>
        <span className='block truncate text-[0.75rem] text-muted-foreground'>{note}</span>
      </span>
      <span className='text-[1.25rem] font-semibold tabular-nums'>
        {value === null ? '—' : nf.format(value)}
      </span>
    </div>
  )
}

const LOADING = 'pointer-events-none animate-pulse opacity-60 transition-opacity'
