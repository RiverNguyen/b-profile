'use server'

import { redirect } from 'next/navigation'

import {
  type FieldErrors,
  fieldErrors,
  type LoginInput,
  loginSchema,
  type ResetInput,
  resetSchema,
  type SendCodeInput,
  sendCodeSchema,
} from '@/lib/admin/schemas'
import { auth } from '@/lib/server/auth'

export type ActionResult =
  | { ok: true; email?: string; sentAt?: number }
  | { ok: false; error?: string; fieldErrors?: FieldErrors }

type AuthResult = Promise<{ error: { status?: number; code?: string } | null }>
// @neon/auth 0.8.2 implements emailOtp on the server instance but types it `unknown`
const emailOtp = (
  auth as unknown as {
    emailOtp: {
      sendVerificationOtp(body: { email: string; type: 'forget-password' }): AuthResult
      resetPassword(body: { email: string; otp: string; password: string }): AuthResult
    }
  }
).emailOtp

export async function signInAction(input: LoginInput): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }
  const { email, password, remember } = parsed.data

  const { error } = await auth.signIn.email({ email, password, rememberMe: remember })
  if (error) {
    // same message for unknown email and wrong password: don't reveal which accounts exist
    const invalid = error.status === 401 || /INVALID|CREDENTIAL|PASSWORD/i.test(error.code ?? '')
    if (!invalid) return { ok: false, error: 'Không đăng nhập được lúc này. Thử lại sau ít phút.' }
    return {
      ok: false,
      error: 'Email hoặc mật khẩu không đúng. Kiểm tra lại rồi thử lần nữa.',
      fieldErrors: { password: 'Mật khẩu không đúng.' },
    }
  }
  redirect('/admin/profiles')
}

export async function signOutAction() {
  await auth.signOut()
  redirect('/admin/login')
}

/** Step 1: mail a 6-digit code. Always "sent", whether or not the account exists. */
export async function sendResetCodeAction(input: SendCodeInput): Promise<ActionResult> {
  const parsed = sendCodeSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }
  await emailOtp.sendVerificationOtp({ email: parsed.data.email, type: 'forget-password' })
  return { ok: true, email: parsed.data.email, sentAt: Date.now() }
}

/** Step 2: code + new strong password (+ confirmation). */
export async function resetPasswordAction(input: ResetInput): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }
  const { email, otp, password } = parsed.data
  const { error } = await emailOtp.resetPassword({ email, otp, password })
  if (error) return { ok: false, fieldErrors: { otp: 'Mã không đúng hoặc đã hết hạn.' } }
  return { ok: true }
}
