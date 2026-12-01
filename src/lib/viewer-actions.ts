'use server'

import { cookies } from 'next/headers'

import { fieldErrors } from '@/lib/admin/schemas'
import { db } from '@/lib/server/db'
import { checkProfilePassword, unlockCookie, unlockToken } from '@/lib/server/profile-password'
import {
  assertUnlockAllowed,
  clearUnlockFailures,
  noteUnlockFailure,
} from '@/lib/server/unlock-attempts'
import { type UnlockInput, unlockSchema } from '@/lib/viewer-schema'

export type UnlockResult =
  | { ok: true }
  | {
      ok: false
      error: 'wrong' | 'locked' | 'invalid'
      retryAfterSec?: number
      fieldErrors?: Partial<Record<string, string>>
    }

/** Password gate of a protected profile. On success the page re-renders with the cookie set. */
export async function unlockProfileAction(input: UnlockInput): Promise<UnlockResult> {
  const parsed = unlockSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: 'invalid', fieldErrors: fieldErrors(parsed.error) }
  }
  const { id, password } = parsed.data

  const limit = await assertUnlockAllowed(id)
  if (!limit.allowed) {
    return {
      ok: false,
      error: 'locked',
      retryAfterSec: Math.ceil(limit.retryAfterMs / 1000),
    }
  }

  const profile = await db.profile.findUnique({
    where: { id },
    select: { id: true, status: true, passwordHash: true },
  })
  if (
    !profile?.passwordHash ||
    profile.status !== 'PUBLISHED' ||
    !checkProfilePassword(password, profile.passwordHash)
  ) {
    const after = await noteUnlockFailure(id)
    if (!after.allowed) {
      return {
        ok: false,
        error: 'locked',
        retryAfterSec: Math.ceil(after.retryAfterMs / 1000),
      }
    }
    return { ok: false, error: 'wrong' }
  }

  await clearUnlockFailures(id)
  ;(await cookies()).set(unlockCookie(profile.id), unlockToken(profile.id, profile.passwordHash), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return { ok: true }
}
