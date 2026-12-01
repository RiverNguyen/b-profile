import { ChartColumn } from 'lucide-react'
import { SWRConfig } from 'swr'

import { StatsView } from '@/app/[locale]/admin/(app)/stats/stats-view'
import { loadStatsParams, statsUrl } from '@/lib/admin/search-params'
import { getProfileStats } from '@/lib/server/analytics'
import { db } from '@/lib/server/db'

export const metadata = { title: 'Thống kê' }

/** First paint is server-rendered: the data for the URL's profile and range seeds SWR's cache. */
export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { days, profile } = await loadStatsParams(searchParams)
  const profiles = await db.profile.findMany({
    orderBy: { viewCount: 'desc' },
    select: { id: true, title: true },
  })
  const defaultId = profiles[0]?.id
  if (!defaultId) {
    return (
      <div className='flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center'>
        <span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
          <ChartColumn className='size-5' />
        </span>
        <p className='text-[1rem] font-medium'>Chưa có số liệu</p>
        <p className='text-muted-foreground'>
          Tải PDF lên và xuất bản hồ sơ đầu tiên để bắt đầu thống kê.
        </p>
      </div>
    )
  }
  const id = profiles.some((p) => p.id === profile) ? profile! : defaultId
  // JSON round trip: the same shape (dates as strings) SWR gets from the API
  const initial = JSON.parse(JSON.stringify(await getProfileStats(id, days))) as unknown

  return (
    <SWRConfig value={{ fallback: { [statsUrl(id, days)]: initial } }}>
      <StatsView
        profiles={profiles}
        defaultId={defaultId}
      />
    </SWRConfig>
  )
}
