/** Brute-force guard for the public profile password gate (per IP + profile). */

export const UNLOCK_MAX_ATTEMPTS = 5
export const UNLOCK_WINDOW_MS = 15 * 60 * 1000

export type UnlockBucket = {
  failures: number
  windowStart: number
}

export type UnlockLimitResult =
  | { allowed: true; remaining: number; bucket: UnlockBucket }
  | { allowed: false; retryAfterMs: number; bucket: UnlockBucket }

export function unlockBucketKey(ip: string, profileId: string) {
  return `${ip}:${profileId}`
}

/** Prefer the left-most X-Forwarded-For hop (the client behind a reverse proxy). */
export function clientIpFrom(h: Headers): string {
  const xff = h.get('x-forwarded-for')
  if (xff) {
    const first = xff.split(',')[0]?.trim()
    if (first) return first
  }
  return h.get('x-real-ip')?.trim() || 'unknown'
}

function freshBucket(now: number): UnlockBucket {
  return { failures: 0, windowStart: now }
}

function activeBucket(bucket: UnlockBucket | undefined, now: number): UnlockBucket {
  if (!bucket || now - bucket.windowStart >= UNLOCK_WINDOW_MS) return freshBucket(now)
  return bucket
}

/** Whether another try is allowed right now (does not mutate). */
export function checkUnlockLimit(
  bucket: UnlockBucket | undefined,
  now: number,
): UnlockLimitResult {
  const current = activeBucket(bucket, now)
  if (current.failures >= UNLOCK_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterMs: Math.max(1, current.windowStart + UNLOCK_WINDOW_MS - now),
      bucket: current,
    }
  }
  return {
    allowed: true,
    remaining: UNLOCK_MAX_ATTEMPTS - current.failures,
    bucket: current,
  }
}

/** Record a failed unlock (wrong password or empty after validation). */
export function recordUnlockFailure(bucket: UnlockBucket | undefined, now: number): UnlockBucket {
  const current = activeBucket(bucket, now)
  return { ...current, failures: current.failures + 1 }
}

/** Drop the bucket after a successful unlock. */
export function clearUnlockLimit(): undefined {
  return undefined
}
