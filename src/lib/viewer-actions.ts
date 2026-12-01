'use server'

import { cookies } from 'next/headers'

import { db } from '@/lib/server/db'
import { checkProfilePassword, unlockCookie, unlockToken } from '@/lib/server/profile-password'

export type UnlockState = { error?: boolean } | null

/** Password gate of a protected profile. On success the page re-renders with the cookie set. */
export async function unlockProfileAction(
  _prev: UnlockState,
  form: FormData,
): Promise<UnlockState> {
  const id = String(form.get('id') ?? '')
  const password = String(form.get('password') ?? '')
  const profile = await db.profile.findUnique({
    where: { id },
    select: { id: true, status: true, passwordHash: true },
  })
  // shortcut: no rate limit yet; add one (per IP + profile) before sharing high-value profiles
  if (
    !profile?.passwordHash ||
    profile.status !== 'PUBLISHED' ||
    !checkProfilePassword(password, profile.passwordHash)
  )
    return { error: true }

  ;(await cookies()).set(unlockCookie(profile.id), unlockToken(profile.id, profile.passwordHash), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return null
}
