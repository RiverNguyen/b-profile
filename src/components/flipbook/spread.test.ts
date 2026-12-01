import { describe, expect, it } from 'vitest'

import { formatSpread, getHalves, getSpread } from '@/components/flipbook/spread'

describe('getSpread', () => {
  it('shows the cover alone', () => {
    expect(getSpread(0, 14, false)).toEqual([0])
  })

  it('pairs odd-left spreads whichever page of the spread is reported', () => {
    expect(getSpread(7, 14, false)).toEqual([7, 8])
    expect(getSpread(8, 14, false)).toEqual([7, 8])
  })

  it('shows a trailing even page alone', () => {
    expect(getSpread(13, 14, false)).toEqual([13])
  })

  it('shows one page in portrait', () => {
    expect(getSpread(8, 14, true)).toEqual([8])
  })
})

describe('getHalves', () => {
  it('cover fills only the right half, trailing page only the left', () => {
    expect(getHalves(0, 14, false)).toEqual({ left: false, right: true })
    expect(getHalves(13, 14, false)).toEqual({ left: true, right: false })
    expect(getHalves(7, 14, false)).toEqual({ left: true, right: true })
    expect(getHalves(0, 14, true)).toEqual({ left: true, right: true })
  })
})

describe('formatSpread', () => {
  it('formats 1-based ranges', () => {
    expect(formatSpread([7, 8], 14)).toBe('8–9 / 14')
    expect(formatSpread([7], 14)).toBe('8 / 14')
    expect(formatSpread([], 0)).toBe('— / —')
  })
})
