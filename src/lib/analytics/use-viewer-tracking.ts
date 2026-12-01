'use client'

import { useCallback, useEffect, useRef } from 'react'

export type ViewerAction = 'contact' | 'share' | 'download'

const BEAT_MS = 15_000

function send(payload: object, beacon = false) {
  const body = JSON.stringify(payload)
  if (beacon && navigator.sendBeacon) return void navigator.sendBeacon('/api/track', body)
  return fetch('/api/track', {
    method: 'POST',
    body,
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * Viewer analytics for one profile: starts a session once, then reports time per page
 * (only while the tab is visible), page turns and actions. Never blocks the reader.
 */
export function useViewerTracking(profileId: string) {
  const sid = useRef<string | null>(null)
  const page = useRef(1)
  const since = useRef(0)

  const flush = useCallback((beacon = false) => {
    if (!sid.current || !since.current) return
    const sec = (performance.now() - since.current) / 1000
    since.current = document.visibilityState === 'visible' ? performance.now() : 0
    if (sec >= 1) void send({ t: 'beat', sid: sid.current, page: page.current, sec }, beacon)
  }, [])

  useEffect(() => {
    if (!profileId) return
    let alive = true
    const url = new URL(window.location.href)
    void (async () => {
      try {
        const res = await fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            t: 'start',
            profileId,
            src: url.searchParams.get('src'),
            ref: document.referrer || null,
          }),
        })
        const data = res.ok ? await res.json() : null
        if (alive && data?.sid) {
          sid.current = data.sid
          since.current = document.visibilityState === 'visible' ? performance.now() : 0
        }
      } catch {
        // analytics is best-effort
      }
    })()

    const tick = setInterval(() => flush(), BEAT_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true)
      else since.current = performance.now()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', () => flush(true))
    return () => {
      alive = false
      clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisibility)
      flush(true)
    }
  }, [profileId, flush])

  const onPageChange = useCallback(
    (next: number) => {
      if (next === page.current) return
      flush()
      page.current = next
      if (sid.current) void send({ t: 'page', sid: sid.current, page: next })
    },
    [flush],
  )

  const onAction = useCallback((type: ViewerAction, detail = '') => {
    if (sid.current) void send({ t: 'event', sid: sid.current, type, detail })
  }, [])

  return { onPageChange, onAction }
}
