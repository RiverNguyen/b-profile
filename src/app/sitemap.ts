import type { MetadataRoute } from 'next'

import { env } from '@/configs/env'
import { routing } from '@/i18n/routing'

const STATIC_PATHS = ['', '/gioi-thieu'] as const

function localizedPath(locale: string, path: string) {
  if (path === '/gioi-thieu' && locale === 'en') {
    return '/en/about'
  }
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
