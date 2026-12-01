import { describe, expect, it } from 'vitest'

import { routing } from './routing'

describe('routing', () => {
  it('defaults to Vietnamese without forced prefix', () => {
    expect(routing.defaultLocale).toBe('vi')
    expect(routing.locales).toEqual(['vi', 'en'])
    expect(routing.localePrefix).toBe('as-needed')
  })

  it('maps gioi-thieu to about for English', () => {
    expect(routing.pathnames['/gioi-thieu']).toEqual({
      vi: '/gioi-thieu',
      en: '/about',
    })
  })
})
