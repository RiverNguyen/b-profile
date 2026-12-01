import 'server-only'

import { redirect } from 'next/navigation'

import { auth } from '@/lib/server/auth'

export type AdminUser = { id: string; name: string; email: string; image?: string | null }

/** Signed-in admin or null. Every admin is a Neon Auth user (public sign-up is off). */
export async function getAdmin(): Promise<AdminUser | null> {
  const { data } = await auth.getSession()
  return data?.user ?? null
}

/** Pages: bounce to the login screen. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdmin()
  if (!user) redirect('/admin/login')
  return user
}

/** Server Actions / Route Handlers: throw, never trust the page redirect alone. */
export async function assertAdmin(): Promise<AdminUser> {
  const user = await getAdmin()
  if (!user) throw new Error('Unauthorized')
  return user
}
