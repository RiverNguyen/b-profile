import 'server-only'

import { files } from '@/lib/server/storage'

export type Usage = { bytes: number; count: number }
export type StorageUsage = {
  /** everything in the bucket: what R2 bills */
  total: Usage
  pdf: Usage
  image: Usage
  /** pre-rendered reader pages (lib/admin/pages.ts) */
  pages: Usage
}

const zero = () => ({ bytes: 0, count: 0 })
/** what pages show when R2 can't be listed (never block the admin on it) */
export const EMPTY_USAGE: StorageUsage = {
  total: zero(),
  pdf: zero(),
  image: zero(),
  pages: zero(),
}

const TTL_MS = 60_000
let cached: { at: number; value: Promise<StorageUsage> } | null = null

async function measure(): Promise<StorageUsage> {
  const usage: StorageUsage = { total: zero(), pdf: zero(), image: zero(), pages: zero() }
  let cursor: string | undefined
  do {
    const page = await files.list({ cursor })
    for (const item of page.items) {
      const size = item.size ?? 0
      const kind = item.key.split('/')[0]
      usage.total.bytes += size
      usage.total.count++
      if (kind === 'pdf' || kind === 'image' || kind === 'pages') {
        usage[kind].bytes += size
        usage[kind].count++
      }
    }
    cursor = page.cursor ?? undefined
  } while (cursor)
  return usage
}

/**
 * Real bucket usage, from listing R2 itself (not the database), so it matches the Cloudflare
 * dashboard. Kept for a minute per server instance: the sidebar shows it on every admin page.
 * shortcut: in-memory, per instance; move to a shared cache if the admin runs on many instances.
 */
export function getStorageUsage(): Promise<StorageUsage> {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    const value = measure().catch((error) => {
      cached = null // don't keep a failure for a minute
      throw error
    })
    cached = { at: Date.now(), value }
  }
  return cached.value
}

/** Call after any upload or delete so the next read re-measures. */
export function invalidateStorageUsage() {
  cached = null
}
