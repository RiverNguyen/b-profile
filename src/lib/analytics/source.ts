export const SOURCES = ['qr', 'zalo', 'email', 'facebook', 'google', 'direct', 'other'] as const
export type Source = (typeof SOURCES)[number]

/** `?src=` on the shared link wins; otherwise guess from the referrer host. */
export function detectSource(
  src: string | null | undefined,
  referrer: string | null | undefined,
): Source {
  const s = src?.toLowerCase()
  if (s && (SOURCES as readonly string[]).includes(s)) return s as Source
  if (!referrer) return 'direct'
  let host = ''
  try {
    host = new URL(referrer).hostname
  } catch {
    return 'other'
  }
  if (/(^|\.)zalo\.(me|vn)$|zaloapp/.test(host)) return 'zalo'
  if (/(^|\.)(facebook|fb|messenger)\.com$|^l\.facebook\.com$/.test(host)) return 'facebook'
  if (/(^|\.)google\./.test(host)) return 'google'
  if (/mail\.|outlook\.|gmail/.test(host)) return 'email'
  return 'other'
}

export function detectDevice(ua: string | null | undefined): 'desktop' | 'mobile' | 'tablet' {
  const u = ua ?? ''
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(u)) return 'tablet'
  if (/Mobi|iPhone|Android/i.test(u)) return 'mobile'
  return 'desktop'
}
