import 'server-only'

import type { Prisma } from '@/generated/prisma/client'
import type { LibraryParams, LibSort } from '@/lib/admin/search-params'
import { db } from '@/lib/server/db'
import { EMPTY_USAGE, getStorageUsage } from '@/lib/server/storage-usage'

const SORTS = {
  new: { createdAt: 'desc' },
  old: { createdAt: 'asc' },
  name: { name: 'asc' },
  size: { size: 'desc' },
} satisfies Record<LibSort, Prisma.AssetOrderByWithRelationInput>

export type AssetRow = {
  id: string
  key: string
  name: string
  kind: 'pdf' | 'image'
  size: number
  pageCount: number | null
  width: number | null
  height: number | null
  folderId: string | null
  createdAt: string
  uploadedByName: string
  deleted: boolean
  usedIn: { id: string; title: string }[]
  thumb: string | null
}

/** Figma 07 library: the files for the URL filters, the folder tree, counts and usage. */
export async function listAssets(p: LibraryParams) {
  const { folder, type, sort } = p
  const q = p.q.trim().slice(0, 100)

  const where: Prisma.AssetWhereInput = {
    deletedAt: folder === 'trash' ? { not: null } : null,
    ...(folder !== 'all' && folder !== 'trash' && { folderId: folder }),
    ...(type !== 'all' && { kind: type }),
    ...(q && { name: { contains: q, mode: 'insensitive' } }),
  }

  const [folders, live, trash, assets, usage] = await Promise.all([
    db.folder.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        _count: { select: { assets: { where: { deletedAt: null } } } },
      },
    }),
    db.asset.count({ where: { deletedAt: null } }),
    db.asset.count({ where: { deletedAt: { not: null } } }),
    // shortcut: no paging, fine for a company's few hundred files; add cursor paging past ~1000
    db.asset.findMany({ where, orderBy: SORTS[sort], take: 500 }),
    // the bucket itself (incl. page images), same figure as the sidebar and the dashboard
    getStorageUsage().catch(() => EMPTY_USAGE),
  ])

  const keys = assets.map((a) => a.key)
  const users = await db.profile.findMany({
    where: {
      OR: [{ pdfKey: { in: keys } }, { coverKey: { in: keys } }, { logoKey: { in: keys } }],
    },
    select: {
      id: true,
      title: true,
      pdfKey: true,
      coverKey: true,
      logoKey: true,
      updatedAt: true,
    },
  })

  const rows: AssetRow[] = assets.map((a) => {
    const usedIn = users.filter((p) => [p.pdfKey, p.coverKey, p.logoKey].includes(a.key))
    // a PDF's thumbnail is the cover of a profile made from it, when there is one
    const cover = users.find((p) => p.pdfKey === a.key && p.coverKey)
    return {
      id: a.id,
      name: a.name,
      kind: a.kind as 'pdf' | 'image',
      size: a.size,
      pageCount: a.pageCount,
      width: a.width,
      height: a.height,
      folderId: a.folderId,
      createdAt: a.createdAt.toISOString(),
      uploadedByName: a.uploadedByName,
      deleted: !!a.deletedAt,
      usedIn: usedIn.map((p) => ({ id: p.id, title: p.title })),
      key: a.key,
      thumb:
        a.kind === 'image'
          ? `/api/files/${a.id}`
          : cover
            ? `/api/profiles/${cover.id}/cover?v=${cover.updatedAt.getTime()}`
            : null,
    }
  })

  return {
    rows,
    folders: folders.map((f) => ({ id: f.id, name: f.name, count: f._count.assets })),
    counts: { all: live, trash },
    usage,
  }
}
export type LibraryData = Awaited<ReturnType<typeof listAssets>>
