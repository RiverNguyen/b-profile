import { describe, expect, it } from 'vitest'

import { routing } from '@/i18n/routing'

describe('routing', () => {
  it('defaults to Vietnamese without forced prefix', () => {
    expect(routing.defaultLocale).toBe('vi')
    expect(routing.locales).toEqual(['vi', 'en'])
    expect(routing.localePrefix).toBe('as-needed')
  })
})
