import type { MetadataRoute } from 'next'

import { env } from '@/configs/env'
import { routing } from '@/i18n/routing'

// shortcut: the home page only; published profiles could be listed here if they should be indexed
const STATIC_PATHS = [''] as const

function localizedPath(locale: string, path: string) {
  if (locale === routing.defaultLocale) {
    return path || '/'
  }
  return path ? `/${locale}${path}` : `/${locale}`
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = env.NEXT_PUBLIC_DOMAIN.replace(/\/$/, '')

  return routing.locales.flatMap((locale) =>
    STATIC_PATHS.map((path) => ({
      url: `${base}${localizedPath(locale, path)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 1 : 0.7,
    })),
  )
}
