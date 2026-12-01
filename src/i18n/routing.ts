import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting({
  locales: ['vi', 'en'],
  defaultLocale: 'vi',
  localePrefix: 'as-needed',
  localeDetection: false,
  pathnames: {
    '/': '/',
    '/flipbook': '/flipbook',
    '/gioi-thieu': {
      vi: '/gioi-thieu',
      en: '/about',
    },
  },
})
