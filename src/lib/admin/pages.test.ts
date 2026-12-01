import { describe, expect, it } from 'vitest'

import { pageUrl, pagesPrefix } from '@/lib/admin/pages'

describe('pagesPrefix', () => {
  it('maps a stored PDF key to its page folder', () => {
    expect(pagesPrefix('pdf/29141811-639d-4945-aa45-523ee525db81.pdf')).toBe(
      'pages/29141811-639d-4945-aa45-523ee525db81/',
    )
  })
  it('rejects anything else (keys come from the browser)', () => {
    for (const key of [
      'image/29141811-639d-4945-aa45-523ee525db81.jpg',
      'pdf/../secret.pdf',
      'pdf/29141811-639d-4945-aa45-523ee525db81.pdf/../x',
      '',
    ])
      expect(pagesPrefix(key)).toBeNull()
  })
})

describe('pageUrl', () => {
  it('versions the URL with the update time', () => {
    expect(pageUrl('p1', 3, '2026-12-01T00:00:00.000Z')).toBe(
      `/api/profiles/p1/page/3?v=${Date.parse('2026-12-01T00:00:00.000Z')}`,
    )
  })
})
