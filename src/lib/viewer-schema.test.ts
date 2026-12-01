import { describe, expect, it } from 'vitest'

import { unlockSchema } from '@/lib/viewer-schema'

describe('unlockSchema', () => {
  it('requires id and a non-empty password', () => {
    expect(unlockSchema.safeParse({ id: 'p1', password: 'secret' }).success).toBe(true)
    const empty = unlockSchema.safeParse({ id: '', password: '' })
    expect(empty.success).toBe(false)
    if (!empty.success) {
      const paths = empty.error.issues.map((i) => i.path.join('.'))
      expect(paths).toEqual(expect.arrayContaining(['id', 'password']))
    }
  })

  it('caps password length', () => {
    const r = unlockSchema.safeParse({ id: 'p1', password: 'x'.repeat(101) })
    expect(r.success).toBe(false)
  })
})
