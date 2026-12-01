'use server'

import { revalidatePath } from 'next/cache'

import {
  type ChangePasswordInput,
  changePasswordSchema,
  type FieldErrors,
  fieldErrors,
  type UpdateProfileInput,
  updateProfileSchema,
} from '@/lib/admin/schemas'
import { auth } from '@/lib/server/auth'
import { assertStaff } from '@/lib/server/session'

export type ActionResult = { ok: true } | { ok: false; error?: string; fieldErrors?: FieldErrors }

export async function updateProfileAction(input: UpdateProfileInput): Promise<ActionResult> {
  await assertStaff()
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }

  const { error } = await auth.updateUser({ name: parsed.data.name })
  if (error) return { ok: false, error: 'Không cập nhật được họ tên lúc này. Thử lại sau.' }

  revalidatePath('/admin', 'layout')
  revalidatePath('/admin/settings')
  return { ok: true }
}

export async function changePasswordAction(input: ChangePasswordInput): Promise<ActionResult> {
  await assertStaff()
  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }

  const { currentPassword, password } = parsed.data
  const { error } = await auth.changePassword({
    currentPassword,
    newPassword: password,
  })
  if (error) {
    const wrong =
      error.status === 400 ||
      error.status === 401 ||
      /INVALID|CREDENTIAL|PASSWORD|CURRENT/i.test(error.code ?? error.message ?? '')
    if (wrong) {
      return {
        ok: false,
        fieldErrors: { currentPassword: 'Mật khẩu hiện tại không đúng.' },
        error: 'Mật khẩu hiện tại không đúng.',
      }
    }
    return { ok: false, error: 'Không đổi được mật khẩu lúc này. Thử lại sau.' }
  }

  return { ok: true }
}
