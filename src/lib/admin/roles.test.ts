import { describe, expect, it } from 'vitest'

import { canManageMembers, canSetMemberRole, toAppRole, toNeonRole } from '@/lib/admin/roles'

describe('toAppRole', () => {
  it('maps Neon admin to admin', () => {
    expect(toAppRole('admin')).toBe('admin')
    expect(toAppRole(['admin'])).toBe('admin')
  })

  it('maps everything else to editor', () => {
    expect(toAppRole('user')).toBe('editor')
    expect(toAppRole(['user'])).toBe('editor')
    expect(toAppRole(undefined)).toBe('editor')
    expect(toAppRole(null)).toBe('editor')
  })
})

describe('toNeonRole / canManageMembers', () => {
  it('round-trips admin and editor', () => {
    expect(toNeonRole('admin')).toBe('admin')
    expect(toNeonRole('editor')).toBe('user')
  })

  it('only admin manages members', () => {
    expect(canManageMembers('admin')).toBe(true)
    expect(canManageMembers('editor')).toBe(false)
  })
})

describe('canSetMemberRole', () => {
  it('blocks changing your own role', () => {
    expect(canSetMemberRole('u1', 'u1')).toBe(false)
    expect(canSetMemberRole('u1', 'u2')).toBe(true)
  })
})
