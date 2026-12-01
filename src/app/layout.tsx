import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { env } from '@/configs/env'

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_DOMAIN),
  title: {
    default: 'Bateco · Hồ sơ năng lực',
    template: '%s · Bateco',
  },
  description: 'Xem hồ sơ năng lực, catalogue của Bateco dạng sách lật trên mọi thiết bị.',
  openGraph: {
    type: 'website',
    siteName: 'Bateco',
    title: 'Bateco · Hồ sơ năng lực',
    description: 'Xem hồ sơ năng lực, catalogue của Bateco dạng sách lật trên mọi thiết bị.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bateco · Hồ sơ năng lực',
    description: 'Xem hồ sơ năng lực, catalogue của Bateco dạng sách lật trên mọi thiết bị.',
  },
}

type Props = {
  children: ReactNode
}

/** Required root layout — html/body live in `[locale]/layout` for correct `lang`. */
export default function RootLayout({ children }: Props) {
  return children
}
