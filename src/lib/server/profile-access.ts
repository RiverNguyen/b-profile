import 'server-only'

import { cookies } from 'next/headers'

import type { Profile } from '@/generated/prisma/client'
import { unlockCookie, unlockToken } from '@/lib/server/profile-password'
import { getAdmin } from '@/lib/server/session'

/** Public may read a published profile (after its password, if any); admins read everything. */
export async function canReadProfile(profile: Pick<Profile, 'id' | 'status' | 'passwordHash'>) {
  if (await getAdmin()) return { ok: true as const, admin: true }
  if (profile.status !== 'PUBLISHED') return { ok: false as const, reason: 'not-found' as const }
  if (profile.passwordHash) {
    const jar = await cookies()
    if (jar.get(unlockCookie(profile.id))?.value !== unlockToken(profile.id, profile.passwordHash))
      return { ok: false as const, reason: 'locked' as const }
  }
  return { ok: true as const, admin: false }
}

/**
 * Published, password-free files are the same for everyone and their URL changes with each
 * update (?v=updatedAt), so a CDN may keep them for good. Anything locked, hidden or unversioned
 * stays private: a shared cache must never hand a locked profile to someone else.
 */
export function assetCacheControl(
  profile: { status: string; passwordHash: string | null },
  url: URL,
) {
  const shareable =
    profile.status === 'PUBLISHED' && !profile.passwordHash && url.searchParams.has('v')
  return shareable
    ? 'public, max-age=31536000, s-maxage=31536000, immutable'
    : 'private, max-age=3600'
}
