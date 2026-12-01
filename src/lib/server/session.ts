import 'server-only'

import { redirect } from 'next/navigation'

import { type AppRole, toAppRole } from '@/lib/admin/roles'
import { auth } from '@/lib/server/auth'

export type StaffUser = {
  id: string
  name: string
  email: string
  image?: string | null
  role: AppRole
}

/** Signed-in staff or null. Public sign-up is off; accounts are created by admins. */
export async function getStaff(): Promise<StaffUser | null> {
  const { data } = await auth.getSession()
  const user = data?.user
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: toAppRole((user as { role?: unknown }).role),
  }
}

/** @deprecated Prefer getStaff — same meaning (any signed-in admin-panel user). */
export const getAdmin = getStaff

/** Pages: bounce to login if signed out. */
export async function requireStaff(): Promise<StaffUser> {
  const user = await getStaff()
  if (!user) redirect('/admin/login')
  return user
}

/** @deprecated Prefer requireStaff. */
export const requireAdmin = requireStaff

/** Server Actions / Route Handlers: throw if signed out. */
export async function assertStaff(): Promise<StaffUser> {
  const user = await getStaff()
  if (!user) throw new Error('Unauthorized')
  return user
}

/** @deprecated Prefer assertStaff. */
export const assertAdmin = assertStaff

/** Pages: staff must be app-role admin (editors → /admin). */
export async function requireAdminRole(): Promise<StaffUser> {
  const user = await requireStaff()
  if (user.role !== 'admin') redirect('/admin')
  return user
}

/** Actions: only app-role admin. */
export async function assertAdminRole(): Promise<StaffUser> {
  const user = await assertStaff()
  if (user.role !== 'admin') throw new Error('Forbidden')
  return user
}
