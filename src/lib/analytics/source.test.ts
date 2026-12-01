import { describe, expect, it } from 'vitest'

import { detectDevice, detectSource } from '@/lib/analytics/source'

describe('detectSource', () => {
  it('prefers ?src= and validates it', () => {
    expect(detectSource('qr', 'https://www.google.com/')).toBe('qr')
    expect(detectSource('hacker', null)).toBe('direct')
  })
  it('maps referrers', () => {
    expect(detectSource(null, 'https://l.facebook.com/l.php')).toBe('facebook')
    expect(detectSource(null, 'https://www.google.com.vn/')).toBe('google')
    expect(detectSource(null, 'https://chat.zalo.me/')).toBe('zalo')
    expect(detectSource(null, 'https://example.org/x')).toBe('other')
    expect(detectSource(null, 'not a url')).toBe('other')
  })
})

describe('detectDevice', () => {
  it('splits phones, tablets and desktops', () => {
    expect(detectDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile')).toBe(
      'mobile',
    )
    expect(detectDevice('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe('tablet')
    expect(detectDevice('Mozilla/5.0 (Linux; Android 14; SM-X710)')).toBe('tablet')
    expect(detectDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('desktop')
  })
})
