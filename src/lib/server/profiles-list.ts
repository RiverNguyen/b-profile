import 'server-only'

import type { Prisma } from '@/generated/prisma/client'
import type { Status } from '@/lib/admin/profile'
import { defaultDir, type ProfilesParams, type Tab } from '@/lib/admin/search-params'
import { db } from '@/lib/server/db'

const TAB_STATUS: Record<Tab, Status | undefined> = {
  all: undefined,
  published: 'PUBLISHED',
  draft: 'DRAFT',
  hidden: 'HIDDEN',
}
const SORT_FIELD = { title: 'title', views: 'viewCount', updated: 'updatedAt' } as const

export type ProfileRow = {
  id: string
  title: string
  slug: string
  status: Status
  viewCount: number
  pageCount: number
  updatedAt: string
  updatedByName: string
  hasPassword: boolean
  hasCover: boolean
}

/** Figma 04 list: one page of profiles for the URL filters, plus the tab counts. */
export async function listProfiles(p: ProfilesParams) {
  const q = p.q.trim().slice(0, 100)
  const dir = p.dir ?? defaultDir(p.sort)

  // shortcut: plain ILIKE, so "nang luc" does not match "năng lực"; add unaccent() if users ask
  const search: Prisma.ProfileWhereInput = {}
  if (q)
    search.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { slug: { contains: q, mode: 'insensitive' } },
    ]
  const tabStatus = TAB_STATUS[p.tab]
  const statuses = tabStatus ? [tabStatus] : []
  const allowed = statuses.length ? statuses.filter((s) => !p.st.length || p.st.includes(s)) : p.st
  const where: Prisma.ProfileWhereInput = {
    ...search,
    ...((statuses.length || p.st.length) && { status: { in: allowed } }),
  }

  const [grouped, total] = await Promise.all([
    db.profile.groupBy({ by: ['status'], where: search, _count: true }),
    db.profile.count({ where }),
  ])
  const pages = Math.max(1, Math.ceil(total / p.size))
  const page = Math.min(Math.max(p.page, 1), pages)

  const rows = await db.profile.findMany({
    where,
    orderBy: [{ [SORT_FIELD[p.sort]]: dir }, { id: 'asc' }],
    skip: (page - 1) * p.size,
    take: p.size,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      viewCount: true,
      pageCount: true,
      updatedAt: true,
      updatedByName: true,
      passwordHash: true,
      coverKey: true,
    },
  })

  const counts: Record<Tab, number> = { all: 0, published: 0, draft: 0, hidden: 0 }
  for (const g of grouped) {
    counts.all += g._count
    const tab = (Object.keys(TAB_STATUS) as Tab[]).find((k) => TAB_STATUS[k] === g.status)
    if (tab) counts[tab] += g._count
  }

  return {
    rows: rows.map<ProfileRow>(({ passwordHash, coverKey, updatedAt, ...r }) => ({
      ...r,
      status: r.status as Status,
      updatedAt: updatedAt.toISOString(),
      hasPassword: !!passwordHash,
      hasCover: !!coverKey,
    })),
    counts,
    total,
    pages,
    /** clamped to the last page */
    page,
  }
}
export type ProfilesList = Awaited<ReturnType<typeof listProfiles>>
