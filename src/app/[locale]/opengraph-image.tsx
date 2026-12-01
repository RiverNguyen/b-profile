import { ImageResponse } from 'next/og'

export const alt = 'Bateco · Hồ sơ năng lực'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

type Props = {
  params: Promise<{ locale: string }>
}

/** Share card for the home page (profiles use their own cover, see p/[slug]). */
export default async function OpenGraphImage({ params }: Props) {
  const { locale } = await params
  const en = locale === 'en'

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: 'linear-gradient(145deg, #1e4a80 0%, #0b2747 100%)',
        color: '#ffffff',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: 4 }}>BATECO</div>
        {/* the wordmark's bars: navy-white with the gold one in the middle */}
        <div style={{ display: 'flex', gap: 10 }}>
          {['#ffffff', '#ffffff', '#c9a227', '#ffffff', '#ffffff'].map((c, i) => (
            <div
              key={i}
              style={{ width: 56, height: 10, background: c }}
            />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.05 }}>
          {en ? 'Company profile' : 'Hồ sơ năng lực'}
        </div>
        <div style={{ fontSize: 32, opacity: 0.8, lineHeight: 1.3 }}>
          {en ? 'Flip through it on any device' : 'Xem dạng sách lật trên mọi thiết bị'}
        </div>
      </div>
    </div>,
    { ...size },
  )
}
