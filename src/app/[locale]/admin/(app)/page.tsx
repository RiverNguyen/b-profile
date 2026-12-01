import { SWRConfig } from 'swr'

import { OverviewView } from '@/app/[locale]/admin/(app)/overview-view'
import type { Json } from '@/lib/admin/fetcher'
import { loadOverviewParams, overviewUrl } from '@/lib/admin/search-params'
import { getOverview } from '@/lib/server/analytics'
import { requireStaff } from '@/lib/server/session'

export const metadata = { title: 'Tổng quan' }

function greeting(name: string) {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date()),
  )
  const part = h < 11 ? 'sáng' : h < 13 ? 'trưa' : h < 18 ? 'chiều' : 'tối'
  return `Chào buổi ${part}, ${name.trim().split(/\s+/).slice(-2).join(' ')}`
}

/** First paint is server-rendered: the data for the URL's range is handed to SWR as its cache. */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireStaff()
  const { days } = await loadOverviewParams(searchParams)
  // JSON round trip: the same shape (dates as strings) SWR gets from the API
  const initial = JSON.parse(JSON.stringify(await getOverview(days))) as Json<
    Awaited<ReturnType<typeof getOverview>>
  >

  return (
    <SWRConfig value={{ fallback: { [overviewUrl(days)]: initial } }}>
      <OverviewView greeting={greeting(user.name || 'bạn')} />
    </SWRConfig>
  )
}
