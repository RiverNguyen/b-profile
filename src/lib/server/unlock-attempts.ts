import 'server-only'

import { headers } from 'next/headers'

import {
  type UnlockBucket,
  checkUnlockLimit,
  clearUnlockLimit,
  clientIpFrom,
  recordUnlockFailure,
  unlockBucketKey,
} from '@/lib/unlock-rate-limit'

/** Process-local store — fine for a single Node/standalone instance. */
const store = new Map<string, UnlockBucket>()

async function keyFor(profileId: string) {
  return unlockBucketKey(clientIpFrom(await headers()), profileId)
}

export async function assertUnlockAllowed(profileId: string) {
  const key = await keyFor(profileId)
  const now = Date.now()
  const result = checkUnlockLimit(store.get(key), now)
  store.set(key, result.bucket)
  return result
}

export async function noteUnlockFailure(profileId: string) {
  const key = await keyFor(profileId)
  const next = recordUnlockFailure(store.get(key), Date.now())
  store.set(key, next)
  return checkUnlockLimit(next, Date.now())
}

export async function clearUnlockFailures(profileId: string) {
  store.delete(await keyFor(profileId))
  clearUnlockLimit()
}

/** Test helper: wipe in-memory state between cases. */
export function __resetUnlockAttemptsForTests() {
  store.clear()
}
