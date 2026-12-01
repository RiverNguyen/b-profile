'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { Prisma } from '@/generated/prisma/client'
import { SLUG_RE, slugify, type Status } from '@/lib/admin/profile'
import {
  fieldErrors,
  imageKeySchema,
  pdfFileSchema,
  type ProfileInput,
  profileSchema,
} from '@/lib/admin/schemas'
import { db } from '@/lib/server/db'
import { deletePages } from '@/lib/server/pages'
import { hashProfilePassword } from '@/lib/server/profile-password'
import { assertAdmin } from '@/lib/server/session'
import { files } from '@/lib/server/storage'
import { invalidateStorageUsage } from '@/lib/server/storage-usage'

const pdfFile = pdfFileSchema
const imageKey = imageKeySchema

async function uniqueSlug(base: string, exceptId?: string) {
  const root = base || 'ho-so'
  for (let i = 1; ; i++) {
    const slug = i === 1 ? root : `${root}-${i}`
    const taken = await db.profile.findFirst({
      where: { slug, ...(exceptId && { NOT: { id: exceptId } }) },
      select: { id: true },
    })
    if (!taken) return slug
  }
}

const done = () => revalidatePath('/[locale]/admin', 'layout')

/** Upload dialog: one PDF → one draft profile. */
export async function createProfileAction(input: unknown) {
  const user = await assertAdmin()
  const data = pdfFile
    .extend({ title: z.string().trim().min(1).max(160), coverKey: imageKey.nullable() })
    .parse(input)
  const profile = await db.profile.create({
    data: {
      ...data,
      slug: await uniqueSlug(slugify(data.title)),
      createdById: user.id,
      updatedByName: user.name || user.email,
    },
    select: { id: true, title: true },
  })
  done()
  return profile
}

export async function checkSlugAction(slug: string, id: string) {
  await assertAdmin()
  if (!SLUG_RE.test(slug))
    return { ok: false, message: 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.' }
  const taken = await db.profile.findFirst({ where: { slug, NOT: { id } }, select: { id: true } })
  return taken
    ? { ok: false, message: 'Slug này đã được dùng cho hồ sơ khác.' }
    : { ok: true, message: 'Hợp lệ' }
}

export type ProfileFormInput = ProfileInput & { publish: boolean }

export async function updateProfileAction(id: string, input: ProfileFormInput) {
  const user = await assertAdmin()
  const current = await db.profile.findUnique({
    where: { id },
    select: { passwordHash: true, status: true, pageCount: true },
  })
  if (!current) return { ok: false as const, error: 'Không tìm thấy hồ sơ.' }

  // same schema as the form; `hasPassword` from the database, not from the browser
  const parsed = profileSchema(!!current.passwordHash, current.pageCount).safeParse(input)
  if (!parsed.success) return { ok: false as const, fieldErrors: fieldErrors(parsed.error) }
  const { passwordEnabled, password, file, toc, ...data } = parsed.data

  if (await db.profile.findFirst({ where: { slug: data.slug, NOT: { id } }, select: { id: true } }))
    return { ok: false as const, fieldErrors: { slug: 'Slug này đã được dùng cho hồ sơ khác.' } }

  await db.profile.update({
    where: { id },
    data: {
      ...data,
      ...(file ?? {}),
      // in page order; an empty list goes back to the PDF's own outline
      toc: toc.length ? [...toc].sort((a, b) => a.page - b.page) : Prisma.DbNull,
      passwordHash: !passwordEnabled
        ? null
        : password
          ? hashProfilePassword(password)
          : current.passwordHash,
      status: input.publish === true ? 'PUBLISHED' : current.status,
      updatedByName: user.name || user.email,
    },
  })
  done()
  return { ok: true as const }
}

export async function setStatusAction(ids: string[], status: Status) {
  const user = await assertAdmin()
  const parsed = z.array(z.string().min(1)).max(500).parse(ids)
  await db.profile.updateMany({
    where: { id: { in: parsed } },
    data: {
      status: z.enum(['DRAFT', 'PUBLISHED', 'HIDDEN']).parse(status),
      updatedByName: user.name || user.email,
    },
  })
  done()
}

export async function deleteProfilesAction(ids: string[], deleteFiles: boolean) {
  await assertAdmin()
  const parsed = z.array(z.string().min(1)).max(500).parse(ids)
  const rows = await db.profile.findMany({
    where: { id: { in: parsed } },
    select: { pdfKey: true, coverKey: true, logoKey: true },
  })
  await db.profile.deleteMany({ where: { id: { in: parsed } } })
  if (deleteFiles) {
    const keys = rows
      .flatMap((r) => [r.pdfKey, r.coverKey, r.logoKey])
      .filter((k): k is string => !!k)
    // after the rows are gone: a failed object delete leaves an orphan file, never a broken profile
    await db.asset.deleteMany({ where: { key: { in: keys } } })
    await Promise.allSettled([...keys.map((k) => files.delete(k)), ...keys.map(deletePages)])
    invalidateStorageUsage()
  }
  done()
}
