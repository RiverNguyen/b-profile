import 'server-only'

import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** Viewer password of a profile: scrypt, stored as "salt:hash" (hex). */
export function hashProfilePassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(password, salt, 32).toString('hex')}`
}

export function checkProfilePassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), 32)
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'))
}

/** Unlock cookie value: bound to the current hash, so changing the password locks everyone out. */
export function unlockToken(profileId: string, passwordHash: string) {
  return createHmac('sha256', process.env.NEON_AUTH_COOKIE_SECRET!)
    .update(`profile-unlock:${profileId}:${passwordHash}`)
    .digest('base64url')
}

export const unlockCookie = (profileId: string) => `pf_${profileId}`
