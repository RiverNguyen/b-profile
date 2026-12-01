import { env } from '@/configs/env'

export type Status = 'DRAFT' | 'PUBLISHED' | 'HIDDEN'

export const STATUS_LABEL: Record<Status, string> = {
  PUBLISHED: 'Đã xuất bản',
  DRAFT: 'Bản nháp',
  HIDDEN: 'Ẩn',
}

export { SLUG_RE, slugify } from '@/lib/admin/slug'

export function publicPath(slug: string) {
  return `/p/${slug}`
}

export function publicUrl(slug: string) {
  return `${env.NEXT_PUBLIC_DOMAIN.replace(/\/$/, '')}${publicPath(slug)}`
}

/** Display form without protocol, as in the design ("eprofile.vn/…"). */
export function displayUrl(slug: string) {
  return publicUrl(slug).replace(/^https?:\/\//, '')
}

export function assetUrl(id: string, asset: 'pdf' | 'cover' | 'logo', version?: Date | string) {
  const v = version ? `?v=${new Date(version).getTime()}` : ''
  return `/api/profiles/${id}/${asset}${v}`
}

export function formatBytes(bytes: number) {
  const fmt = (n: number, unit: string) =>
    `${n.toFixed(1).replace(/\.0$/, '').replace('.', ',')} ${unit}`
  if (bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  if (bytes < 1024 ** 3) return fmt(bytes / 1024 ** 2, 'MB')
  return fmt(bytes / 1024 ** 3, 'GB')
}

export { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/admin/schemas'

/**
 * Storage shown as "x / quota": the Cloudflare R2 free tier, 10 GB-month of Standard storage
 * (R2 subscription page, 2026-12). Past it R2 bills $0.015/GB-month, so this is a guide, not a cap.
 */
export const STORAGE_QUOTA_BYTES = 10 * 1024 ** 3
