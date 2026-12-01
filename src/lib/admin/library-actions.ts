'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { db } from '@/lib/server/db'
import { deletePages } from '@/lib/server/pages'
import { assertAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'
import { invalidateStorageUsage } from '@/lib/server/storage-usage'

const ids = z.array(z.string().min(1)).min(1).max(500)
const done = () => revalidatePath('/[locale]/admin', 'layout')

export async function createFolderAction(name: string) {
  await assertAdmin()
  const folder = await db.folder.create({
    data: { name: z.string().trim().min(1).max(80).parse(name) },
  })
  done()
  return folder.id
}

/** Rename keeps the extension: the name field edits the base only (Figma 07 "Tên tệp … .pdf"). */
export async function renameAssetAction(id: string, base: string) {
  await assertAdmin()
  const asset = await db.asset.findUniqueOrThrow({ where: { id }, select: { name: true } })
  const ext = asset.name.match(/\.[a-z0-9]+$/i)?.[0] ?? ''
  const clean = z.string().trim().min(1).max(200).parse(base.replace(/[\\/]/g, '-'))
  await db.asset.update({ where: { id }, data: { name: clean + ext } })
  done()
}

export async function moveAssetsAction(assetIds: string[], folderId: string | null) {
  await assertAdmin()
  if (folderId) await db.folder.findUniqueOrThrow({ where: { id: folderId }, select: { id: true } })
  await db.asset.updateMany({ where: { id: { in: ids.parse(assetIds) } }, data: { folderId } })
  done()
}

export async function trashAssetsAction(assetIds: string[]) {
  await assertAdmin()
  await db.asset.updateMany({
    where: { id: { in: ids.parse(assetIds) } },
    data: { deletedAt: new Date() },
  })
  done()
}

export async function restoreAssetsAction(assetIds: string[]) {
  await assertAdmin()
  await db.asset.updateMany({
    where: { id: { in: ids.parse(assetIds) } },
    data: { deletedAt: null },
  })
  done()
}

/** Permanent delete from the trash. Files a profile still points at are refused, never broken. */
export async function purgeAssetsAction(assetIds: string[]) {
  await assertAdmin()
  const rows = await db.asset.findMany({
    where: { id: { in: ids.parse(assetIds) }, deletedAt: { not: null } },
    select: { id: true, key: true, name: true },
  })
  const keys = rows.map((r) => r.key)
  const used = await db.profile.findMany({
    where: {
      OR: [{ pdfKey: { in: keys } }, { coverKey: { in: keys } }, { logoKey: { in: keys } }],
    },
    select: { pdfKey: true, coverKey: true, logoKey: true },
  })
  const usedKeys = new Set(used.flatMap((p) => [p.pdfKey, p.coverKey, p.logoKey]))
  const free = rows.filter((r) => !usedKeys.has(r.key))
  await db.asset.deleteMany({ where: { id: { in: free.map((r) => r.id) } } })
  // rows first: a failed object delete leaves an orphan object, never a dangling row
  await Promise.allSettled([
    ...free.map((r) => files.delete(r.key)),
    ...free.map((r) => deletePages(r.key)), // no-op for images
  ])
  invalidateStorageUsage()
  done()
  return {
    deleted: free.length,
    blocked: rows.filter((r) => usedKeys.has(r.key)).map((r) => r.name),
  }
}

export async function renameFolderAction(id: string, name: string) {
  await assertAdmin()
  await db.folder.update({
    where: { id },
    data: { name: z.string().trim().min(1).max(80).parse(name) },
  })
  done()
}

/** Deleting a folder keeps its files: they move back to "Tất cả tệp" (folderId → null). */
export async function deleteFolderAction(id: string) {
  await assertAdmin()
  await db.folder.delete({ where: { id } })
  done()
}
