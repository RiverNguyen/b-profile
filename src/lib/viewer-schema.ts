import { z } from 'zod'

/**
 * Public password gate: same schema for react-hook-form (browser) and the unlock
 * Server Action (never trust the client alone).
 */
export const unlockSchema = z.object({
  id: z.string().min(1, 'Thiếu hồ sơ.'),
  password: z.string().min(1, 'Nhập mật khẩu.').max(100, 'Mật khẩu quá dài.'),
})
export type UnlockInput = z.input<typeof unlockSchema>
