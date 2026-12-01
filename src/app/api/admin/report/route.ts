import { getOverview, getProfileStats, parseRange } from '@/lib/server/analytics'
import { getAdmin } from '@/lib/server/session'

const csv = (rows: (string | number)[][]) =>
  // BOM so Excel opens Vietnamese text as UTF-8
  '﻿' +
  rows
    .map((r) =>
      r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(','),
    )
    .join('\n')

/** "Xuất báo cáo" (Figma 03) and "Xuất CSV" (Figma 09): daily views as CSV. */
export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response('Unauthorized', { status: 401 })
  const url = new URL(req.url)
  const days = parseRange(url.searchParams.get('days') ?? undefined)
  const profileId = url.searchParams.get('profile')

  const data = profileId ? await getProfileStats(profileId, days) : await getOverview(days)
  if (!data) return new Response('Not found', { status: 404 })

  const rows: (string | number)[][] = [['Ngày', 'Lượt xem', 'Người xem duy nhất']]
  for (const p of data.series) rows.push([p.day, p.views, p.visitors])
  const name = `bao-cao-${'profile' in data ? data.profile.slug : 'tong-quan'}-${days}-ngay.csv`
  return new Response(csv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  })
}
