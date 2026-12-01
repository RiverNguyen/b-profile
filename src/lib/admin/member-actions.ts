'use server'

import { revalidatePath } from 'next/cache'

import { type AppRole, canSetMemberRole, toAppRole, toNeonRole } from '@/lib/admin/roles'
import {
  type CreateMemberInput,
  type FieldErrors,
  fieldErrors,
  createMemberSchema,
  type SetMemberRoleInput,
  setMemberRoleSchema,
} from '@/lib/admin/schemas'
import { auth } from '@/lib/server/auth'
import { assertAdminRole } from '@/lib/server/session'

export type ActionResult = { ok: true } | { ok: false; error?: string; fieldErrors?: FieldErrors }

export type Member = {
  id: string
  name: string
  email: string
  role: AppRole
}

type AuthError = { message?: string; status?: number; code?: string } | null

type ListedUser = { id: string; name?: string | null; email: string; role?: unknown }

type AdminApi = {
  createUser(body: {
    email: string
    password: string
    name: string
    role?: 'admin' | 'user'
  }): Promise<{ data?: { user?: { id: string } } | null; error: AuthError }>
  listUsers(opts?: {
    query?: { limit?: number; sortBy?: string; sortDirection?: 'asc' | 'desc' }
  }): Promise<{
    data?: { users?: ListedUser[] } | null
    error: AuthError
  }>
  setRole(body: {
    userId: string
    role: 'admin' | 'user'
  }): Promise<{ data?: unknown; error: AuthError }>
}

const admin = (auth as unknown as { admin: AdminApi }).admin

function mapMember(u: { id: string; name?: string | null; email: string; role?: unknown }): Member {
  return {
    id: u.id,
    name: u.name?.trim() || u.email,
    email: u.email,
    role: toAppRole(u.role),
  }
}

/** Settings page: list staff accounts (admin role only). */
export async function listMembers(): Promise<Member[]> {
  await assertAdminRole()
  const { data, error } = await admin.listUsers({
    query: { limit: 100, sortBy: 'createdAt', sortDirection: 'desc' },
  })
  if (error) throw new Error(error.message || 'Không tải được danh sách thành viên.')
  return (data?.users ?? []).map(mapMember)
}

export async function createMemberAction(input: CreateMemberInput): Promise<ActionResult> {
  await assertAdminRole()
  const parsed = createMemberSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }

  const { name, email, password, role } = parsed.data
  const neonRole = toNeonRole(role)

  const { data, error } = await admin.createUser({
    email,
    password,
    name,
    role: neonRole,
  })
  if (error) {
    const taken =
      error.status === 422 ||
      /EXIST|ALREADY|UNIQUE|DUPLICATE/i.test(error.code ?? error.message ?? '')
    if (taken) {
      return {
        ok: false,
        fieldErrors: { email: 'Email này đã có tài khoản.' },
        error: 'Email này đã có tài khoản.',
      }
    }
    return { ok: false, error: 'Không tạo được thành viên lúc này. Thử lại sau ít phút.' }
  }

  const userId = data?.user?.id
  if (userId) {
    // ensure role sticks even if createUser ignored the field
    const set = await admin.setRole({ userId, role: neonRole })
    if (set.error) {
      return {
        ok: false,
        error: 'Đã tạo tài khoản nhưng chưa gán được vai trò. Thử đổi role trong bảng.',
      }
    }
  }

  revalidatePath('/admin/users')
  return { ok: true }
}

export async function setMemberRoleAction(input: SetMemberRoleInput): Promise<ActionResult> {
  const actor = await assertAdminRole()
  const parsed = setMemberRoleSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }

  const { userId, role } = parsed.data
  if (!canSetMemberRole(actor.id, userId)) {
    return { ok: false, error: 'Bạn không thể đổi vai trò của chính mình.' }
  }

  const { error } = await admin.setRole({ userId, role: toNeonRole(role) })
  if (error) return { ok: false, error: 'Không đổi được vai trò lúc này. Thử lại sau.' }

  revalidatePath('/admin/users')
  return { ok: true }
}
