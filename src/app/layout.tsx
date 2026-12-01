import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { env } from '@/configs/env'

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_DOMAIN),
  title: {
    default: 'Next.js 16 Template Docs',
    template: '%s · Next.js 16 Template',
  },
  description: 'Source overview and how this Next.js 16 template works.',
  openGraph: {
    type: 'website',
    siteName: 'Next.js 16 Template',
    title: 'Next.js 16 Template Docs',
    description: 'Source overview and how this Next.js 16 template works.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Next.js 16 Template Docs',
    description: 'Source overview and how this Next.js 16 template works.',
  },
}

type Props = {
  children: ReactNode
}

/** Required root layout — html/body live in `[locale]/layout` for correct `lang`. */
export default function RootLayout({ children }: Props) {
  return children
}
