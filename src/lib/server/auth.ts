import 'server-only'

import { createNeonAuth } from '@neon/auth/next/server'

// Neon Auth = managed Better Auth: users/sessions live in the branch's `neon_auth` schema.
// Public sign-up is disabled on the branch; admins are created with `neon neon-auth user create`
// and set their password through "Quên mật khẩu" (email OTP).
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
})
