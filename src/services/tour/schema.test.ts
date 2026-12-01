import { describe, expect, it } from 'vitest'

import { TourSchema, ToursResponseSchema } from './schema'

describe('TourSchema', () => {
  it('accepts a tour with known and extra fields', () => {
    const result = TourSchema.parse({
      id: 1,
      title: 'Ha Long Bay',
      price: 199,
    })

    expect(result.title).toBe('Ha Long Bay')
    expect(result).toMatchObject({ price: 199 })
  })
})

describe('ToursResponseSchema', () => {
  it('accepts a bare array of tours', () => {
    const result = ToursResponseSchema.parse([{ id: 'a', name: 'Tour A' }])
    expect(Array.isArray(result)).toBe(true)
  })

  it('accepts an object envelope with data[]', () => {
    const result = ToursResponseSchema.parse({
      data: [{ id: 2, title: 'Tour B' }],
      meta: { total: 1 },
    })

    expect('data' in result && result.data?.[0]?.title).toBe('Tour B')
  })

  it('rejects clearly invalid payloads', () => {
    expect(() => ToursResponseSchema.parse('nope')).toThrow()
  })
})
