import { UsersView } from '@/app/[locale]/admin/(app)/users/users-view'
import { listMembers } from '@/lib/admin/member-actions'
import { requireAdminRole } from '@/lib/server/session'

export const metadata = { title: 'Thành viên' }

export default async function UsersPage() {
  const user = await requireAdminRole()
  const members = await listMembers()
  return (
    <UsersView
      members={members}
      currentUserId={user.id}
    />
  )
}
