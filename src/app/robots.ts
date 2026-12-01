import type { MetadataRoute } from 'next'

import { env } from '@/configs/env'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${env.NEXT_PUBLIC_DOMAIN}/sitemap.xml`,
  }
}
