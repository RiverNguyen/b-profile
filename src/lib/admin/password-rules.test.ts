import { describe, expect, it } from 'vitest'

import { isStrongPassword, PASSWORD_RULES } from '@/lib/admin/password-rules'

const failing = (p: string) => PASSWORD_RULES.filter((r) => !r.test(p)).map((r) => r.id)

describe('password rules', () => {
  it('accepts 8+ chars with a capital and a special character', () => {
    expect(isStrongPassword('Bateco@2026')).toBe(true)
    expect(isStrongPassword('đẤt-nước1')).toBe(true) // Vietnamese capital
  })
  it('names each missing rule', () => {
    expect(failing('Ab@1')).toEqual(['length'])
    expect(failing('bateco@2026')).toEqual(['upper'])
    expect(failing('Bateco2026')).toEqual(['special'])
    expect(failing('Bateco 2026')).toEqual(['special']) // a space is not a special character
    expect(failing('')).toEqual(['length', 'upper', 'special'])
  })
})
