import 'server-only'

import { Prisma } from '@/generated/prisma/client'
import { RANGES, type RangeDays } from '@/lib/admin/ranges'
import { db } from '@/lib/server/db'
import { EMPTY_USAGE, getStorageUsage } from '@/lib/server/storage-usage'

export { RANGES, type RangeDays }
export const parseRange = (v?: string): RangeDays =>
  RANGES.includes(Number(v) as RangeDays) ? (Number(v) as RangeDays) : 30

const TZ = 'Asia/Ho_Chi_Minh'
const DAY = 86_400_000

/** [from, to) of the last `days` days, and the same-length period just before it. */
function periods(days: number) {
  const to = new Date()
  const from = new Date(to.getTime() - days * DAY)
  const prevFrom = new Date(from.getTime() - days * DAY)
  return { from, to, prevFrom }
}

/** % change vs the previous period; null when there is nothing to compare with. */
export function delta(now: number, before: number) {
  if (!before) return null
  return ((now - before) / before) * 100
}

export type DailyPoint = { day: string; views: number; visitors: number }

/** Sessions and distinct visitors per local day, zero-filled so the chart has no gaps. */
async function daily(from: Date, days: number, profileId?: string): Promise<DailyPoint[]> {
  const byProfile = profileId ? Prisma.sql`AND "profileId" = ${profileId}` : Prisma.empty
  const rows = await db.$queryRaw<{ day: string; views: number; visitors: number }[]>`
    SELECT to_char(("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
           count(*)::int AS views,
           count(DISTINCT "visitorId")::int AS visitors
    FROM "ViewSession"
    WHERE "startedAt" >= ${from} ${byProfile}
    GROUP BY 1`
  const map = new Map(rows.map((r) => [r.day, r]))
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }) // YYYY-MM-DD
  return Array.from({ length: days }, (_, i) => {
    const day = fmt.format(new Date(from.getTime() + (i + 1) * DAY))
    const r = map.get(day)
    return { day, views: r?.views ?? 0, visitors: r?.visitors ?? 0 }
  })
}

async function countEvents(type: string, from: Date, to: Date, profileId?: string) {
  return db.viewerEvent.count({
    where: { type, createdAt: { gte: from, lt: to }, ...(profileId && { profileId }) },
  })
}

async function countSessions(from: Date, to: Date, profileId?: string) {
  return db.viewSession.count({
    where: { startedAt: { gte: from, lt: to }, ...(profileId && { profileId }) },
  })
}

/** Figma 03 · Tổng quan */
export async function getOverview(days: RangeDays) {
  const { from, to, prevFrom } = periods(days)

  const [
    statusCounts,
    newProfiles,
    views,
    prevViews,
    downloads,
    prevDownloads,
    shares,
    prevShares,
    shareBy,
  ] = await Promise.all([
    db.profile.groupBy({ by: ['status'], _count: true }),
    db.profile.count({ where: { createdAt: { gte: from } } }),
    countSessions(from, to),
    countSessions(prevFrom, from),
    countEvents('download', from, to),
    countEvents('download', prevFrom, from),
    countEvents('share', from, to),
    countEvents('share', prevFrom, from),
    db.viewerEvent.groupBy({
      by: ['detail'],
      where: { type: 'share', createdAt: { gte: from } },
      _count: true,
    }),
  ])

  const status = { PUBLISHED: 0, DRAFT: 0, HIDDEN: 0 }
  for (const g of statusCounts) status[g.status] = g._count
  const totalProfiles = status.PUBLISHED + status.DRAFT + status.HIDDEN

  const top = await db.viewSession.groupBy({
    by: ['profileId'],
    where: { startedAt: { gte: from } },
    _count: true,
    orderBy: { _count: { profileId: 'desc' } },
    take: 5,
  })
  const topProfiles = await db.profile.findMany({
    where: { id: { in: top.map((t) => t.profileId) } },
    select: {
      id: true,
      title: true,
      pageCount: true,
      status: true,
      coverKey: true,
      updatedAt: true,
    },
  })

  const recent = await db.profile.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: {
      id: true,
      pdfName: true,
      pdfSize: true,
      pageCount: true,
      createdAt: true,
      coverKey: true,
    },
  })

  const topShare = shareBy.sort((a, b) => b._count - a._count)[0]

  return {
    kpi: {
      profiles: { total: totalProfiles, created: newProfiles, ...status },
      views: { value: views, delta: delta(views, prevViews) },
      downloads: { value: downloads, delta: delta(downloads, prevDownloads) },
      shares: {
        value: shares,
        delta: delta(shares, prevShares),
        top:
          topShare && shares
            ? { detail: topShare.detail, pct: (topShare._count / shares) * 100 }
            : null,
      },
    },
    series: await daily(from, days),
    topProfiles: top.flatMap((t) => {
      const p = topProfiles.find((x) => x.id === t.profileId)
      return p ? [{ ...p, views: t._count }] : []
    }),
    recent,
    storage: await getStorageUsage().catch(() => EMPTY_USAGE),
  }
}

/** Figma 09 · Thống kê một hồ sơ */
export async function getProfileStats(profileId: string, days: RangeDays) {
  const { from, to, prevFrom } = periods(days)
  const profile = await db.profile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      title: true,
      slug: true,
      pageCount: true,
      coverKey: true,
      updatedAt: true,
      allowDownload: true,
    },
  })
  if (!profile) return null
  const inRange = { profileId, startedAt: { gte: from, lt: to } }

  const [
    views,
    prevViews,
    visitors,
    prevVisitors,
    durations,
    prevDurations,
    completed,
    prevCompleted,
  ] = await Promise.all([
    countSessions(from, to, profileId),
    countSessions(prevFrom, from, profileId),
    db.viewSession.findMany({
      where: inRange,
      distinct: ['visitorId'],
      select: { visitorId: true },
    }),
    db.viewSession.findMany({
      where: { profileId, startedAt: { gte: prevFrom, lt: from } },
      distinct: ['visitorId'],
      select: { visitorId: true },
    }),
    db.viewSession.aggregate({ where: inRange, _avg: { durationSec: true } }),
    db.viewSession.aggregate({
      where: { profileId, startedAt: { gte: prevFrom, lt: from } },
      _avg: { durationSec: true },
    }),
    db.viewSession.count({
      where: { ...inRange, maxPage: { gte: Math.max(1, profile.pageCount) } },
    }),
    db.viewSession.count({
      where: {
        profileId,
        startedAt: { gte: prevFrom, lt: from },
        maxPage: { gte: Math.max(1, profile.pageCount) },
      },
    }),
  ])

  // visitors seen before this period count as returning
  const returning = await db.viewSession.findMany({
    where: {
      profileId,
      startedAt: { lt: from },
      visitorId: { in: visitors.map((v) => v.visitorId) },
    },
    distinct: ['visitorId'],
    select: { visitorId: true },
  })

  const pagesRaw = await db.$queryRaw<{ page: number; views: number; seconds: number }[]>`
    SELECT ps.page, sum(ps.views)::int AS views, sum(ps.seconds)::int AS seconds
    FROM "PageStat" ps JOIN "ViewSession" s ON s.id = ps."sessionId"
    WHERE s."profileId" = ${profileId} AND s."startedAt" >= ${from}
    GROUP BY ps.page ORDER BY views DESC LIMIT 8`

  const avgPages = await db.$queryRaw<{ avg: number | null }[]>`
    SELECT avg(c)::float AS avg FROM (
      SELECT count(*) AS c FROM "PageStat" ps JOIN "ViewSession" s ON s.id = ps."sessionId"
      WHERE s."profileId" = ${profileId} AND s."startedAt" >= ${from} GROUP BY ps."sessionId") t`

  const [devices, sources, events] = await Promise.all([
    db.$queryRaw<{ device: string; visitors: number }[]>`
      SELECT device, count(DISTINCT "visitorId")::int AS visitors FROM "ViewSession"
      WHERE "profileId" = ${profileId} AND "startedAt" >= ${from} GROUP BY device`,
    db.viewSession.groupBy({ by: ['source'], where: inRange, _count: true }),
    db.viewerEvent.groupBy({
      by: ['type', 'detail'],
      where: { profileId, createdAt: { gte: from, lt: to } },
      _count: true,
    }),
  ])

  const avg = durations._avg.durationSec ?? 0
  const prevAvg = prevDurations._avg.durationSec ?? 0
  const rate = views ? (completed / views) * 100 : 0
  const prevRate = prevViews ? (prevCompleted / prevViews) * 100 : 0

  return {
    profile,
    range: { from, to },
    kpi: {
      views: { value: views, delta: delta(views, prevViews) },
      visitors: {
        value: visitors.length,
        delta: delta(visitors.length, prevVisitors.length),
        newPct: visitors.length
          ? ((visitors.length - returning.length) / visitors.length) * 100
          : 0,
      },
      duration: {
        value: avg,
        diff: prevViews ? avg - prevAvg : null,
        avgPages: avgPages[0]?.avg ?? 0,
      },
      completion: { value: rate, diff: prevViews ? rate - prevRate : null },
    },
    series: await daily(from, days, profileId),
    pages: pagesRaw.map((p) => ({ ...p, avgSec: p.views ? p.seconds / p.views : 0 })),
    devices,
    sources: sources
      .map((s) => ({ source: s.source, views: s._count }))
      .sort((a, b) => b.views - a.views),
    events: events.map((e) => ({ type: e.type, detail: e.detail, count: e._count })),
  }
}

export type Overview = Awaited<ReturnType<typeof getOverview>>
export type ProfileStats = NonNullable<Awaited<ReturnType<typeof getProfileStats>>>
