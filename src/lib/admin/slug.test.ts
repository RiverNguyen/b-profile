import { describe, expect, it } from 'vitest'

import { slugify, SLUG_RE } from '@/lib/admin/slug'

describe('slugify', () => {
  it('folds Vietnamese marks and đ', () => {
    expect(slugify('Hồ sơ năng lực 2026')).toBe('ho-so-nang-luc-2026')
    expect(slugify('Đặng Đức — Báo cáo Phát triển bền vững')).toBe(
      'dang-duc-bao-cao-phat-trien-ben-vung',
    )
  })

  it('trims separators and yields valid slugs', () => {
    const s = slugify('  ***catalogue_điện   mặt trời!! ')
    expect(s).toBe('catalogue-dien-mat-troi')
    expect(SLUG_RE.test(s)).toBe(true)
    expect(slugify('!!!')).toBe('')
  })
})
