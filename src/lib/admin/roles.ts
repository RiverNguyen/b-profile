/** App roles. Neon Auth stores Better Auth roles `admin` | `user`; we map `user` → editor. */

export const APP_ROLES = ['admin', 'editor'] as const
export type AppRole = (typeof APP_ROLES)[number]

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: 'Quản trị',
  editor: 'Biên tập',
}

/** Neon / Better Auth role string → app role. */
export function toAppRole(neonRole: unknown): AppRole {
  const raw = Array.isArray(neonRole) ? neonRole[0] : neonRole
  return raw === 'admin' ? 'admin' : 'editor'
}

/** App role → Neon Auth role for createUser / setRole. */
export function toNeonRole(role: AppRole): 'admin' | 'user' {
  return role === 'admin' ? 'admin' : 'user'
}

export function canManageMembers(role: AppRole) {
  return role === 'admin'
}

/** Admins cannot change their own role (avoids locking out the last admin). */
export function canSetMemberRole(actorId: string, targetUserId: string) {
  return actorId !== targetUserId
}
