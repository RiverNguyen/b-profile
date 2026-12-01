import { notFound } from 'next/navigation'

import { ProfileEditor } from '@/app/[locale]/admin/(app)/profiles/[id]/profile-editor'
import type { Status } from '@/lib/admin/profile'
import { readToc } from '@/lib/admin/schemas'
import { db } from '@/lib/server/db'

export const metadata = { title: 'Chỉnh sửa hồ sơ' }

export default async function EditProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const p = await db.profile.findUnique({ where: { id } })
  if (!p) notFound()

  const { passwordHash, createdAt, updatedAt, toc, ...rest } = p
  return (
    <ProfileEditor
      // re-mount after a save so the form restarts from the stored values
      key={updatedAt.toISOString()}
      profile={{
        ...rest,
        status: p.status as Status,
        hasPassword: !!passwordHash,
        toc: readToc(toc),
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
      }}
    />
  )
}
