import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  UNLOCK_MAX_ATTEMPTS,
  UNLOCK_WINDOW_MS,
  checkUnlockLimit,
  clearUnlockLimit,
  clientIpFrom,
  recordUnlockFailure,
  unlockBucketKey,
} from '@/lib/unlock-rate-limit'

describe('unlockBucketKey', () => {
  it('joins ip and profile id', () => {
    expect(unlockBucketKey('1.2.3.4', 'cmx123')).toBe('1.2.3.4:cmx123')
  })
})

describe('clientIpFrom', () => {
  it('uses the first X-Forwarded-For hop', () => {
    const h = new Headers({ 'x-forwarded-for': ' 203.0.113.9 , 10.0.0.1' })
    expect(clientIpFrom(h)).toBe('203.0.113.9')
  })

  it('falls back to X-Real-IP then unknown', () => {
    expect(clientIpFrom(new Headers({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2')
    expect(clientIpFrom(new Headers())).toBe('unknown')
  })
})

describe('checkUnlockLimit / recordUnlockFailure', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-01T10:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows the first attempt with a fresh bucket', () => {
    const now = Date.now()
    const r = checkUnlockLimit(undefined, now)
    expect(r).toEqual({
      allowed: true,
      remaining: UNLOCK_MAX_ATTEMPTS,
      bucket: { failures: 0, windowStart: now },
    })
  })

  it('locks after max failures in the window', () => {
    let bucket = undefined as ReturnType<typeof recordUnlockFailure> | undefined
    const now = Date.now()
    for (let i = 0; i < UNLOCK_MAX_ATTEMPTS; i++) {
      bucket = recordUnlockFailure(bucket, now)
    }
    const r = checkUnlockLimit(bucket, now)
    expect(r.allowed).toBe(false)
    if (!r.allowed) {
      expect(r.retryAfterMs).toBe(UNLOCK_WINDOW_MS)
      expect(r.bucket.failures).toBe(UNLOCK_MAX_ATTEMPTS)
    }
  })

  it('counts remaining attempts before the cap', () => {
    const now = Date.now()
    const bucket = recordUnlockFailure(undefined, now)
    const r = checkUnlockLimit(bucket, now)
    expect(r).toMatchObject({ allowed: true, remaining: UNLOCK_MAX_ATTEMPTS - 1 })
  })

  it('resets the window after it expires', () => {
    const start = Date.now()
    let bucket = undefined as ReturnType<typeof recordUnlockFailure> | undefined
    for (let i = 0; i < UNLOCK_MAX_ATTEMPTS; i++) {
      bucket = recordUnlockFailure(bucket, start)
    }
    expect(checkUnlockLimit(bucket, start).allowed).toBe(false)

    vi.advanceTimersByTime(UNLOCK_WINDOW_MS)
    const later = Date.now()
    const r = checkUnlockLimit(bucket, later)
    expect(r.allowed).toBe(true)
    if (r.allowed) expect(r.remaining).toBe(UNLOCK_MAX_ATTEMPTS)
  })

  it('clearUnlockLimit drops the bucket', () => {
    expect(clearUnlockLimit()).toBeUndefined()
  })
})
