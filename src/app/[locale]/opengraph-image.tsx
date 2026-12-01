import { ImageResponse } from 'next/og'

import { routing } from '@/i18n/routing'

export const alt = 'Next.js 16 Template'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

type Props = {
  params: Promise<{ locale: string }>
}

export default async function OpenGraphImage({ params }: Props) {
  const { locale } = await params
  const label = locale === 'vi' ? 'Tài liệu template' : 'Template docs'
  const localeTag = routing.locales.includes(locale as 'vi' | 'en') ? locale.toUpperCase() : 'VI'

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 64,
        background: 'linear-gradient(145deg, #0b1220 0%, #1a2332 55%, #243044 100%)',
        color: '#f4f7fb',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          fontSize: 28,
          letterSpacing: 4,
          textTransform: 'uppercase',
          opacity: 0.72,
        }}
      >
        <span>{localeTag}</span>
        <span>·</span>
        <span>{label}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.05 }}>
          Next.js 16 Template
        </div>
        <div style={{ fontSize: 32, maxWidth: 820, opacity: 0.82, lineHeight: 1.3 }}>
          App Router · next-intl · Tailwind 4 · standalone deploy
        </div>
      </div>
    </div>,
    { ...size },
  )
}
