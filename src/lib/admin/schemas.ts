import { z } from 'zod'

import { isStrongPassword } from '@/lib/admin/password-rules'
import { APP_ROLES } from '@/lib/admin/roles'
import { SLUG_RE } from '@/lib/admin/slug'

/**
 * One set of rules for both sides: react-hook-form validates with these in the browser
 * (zodResolver), and the Server Actions parse the same schemas again (never trust the client).
 */

export const MAX_PDF_BYTES = 200 * 1024 * 1024
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

/** Keys minted by /api/admin/upload: `<kind>/<uuid>.<ext>`. Anything else is rejected. */
export const OBJECT_KEY_RE = /^(pdf|image)\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/

/** First message per field, in the shape both the form (setError) and the actions return. */
export type FieldErrors = Partial<Record<string, string>>
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'root'
    out[key] ??= issue.message
  }
  return out
}

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Nhập email.')
  .pipe(z.email('Email không hợp lệ.'))

// ---- auth ----

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Nhập mật khẩu.'),
  remember: z.boolean(),
})
export type LoginInput = z.input<typeof loginSchema>

export const sendCodeSchema = z.object({ email })
export type SendCodeInput = z.input<typeof sendCodeSchema>

export const resetSchema = z
  .object({
    email,
    otp: z.string().regex(/^\d{6}$/, 'Nhập đủ 6 số của mã.'),
    password: z.string().refine(isStrongPassword, 'Mật khẩu chưa đạt đủ các điều kiện bên dưới.'),
    confirm: z.string().min(1, 'Nhập lại mật khẩu.'),
  })
  .refine((d) => d.password === d.confirm, {
    path: ['confirm'],
    message: 'Mật khẩu xác nhận không khớp.',
  })
export type ResetInput = z.input<typeof resetSchema>

// ---- account settings ----

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Nhập họ tên.').max(100, 'Tối đa 100 ký tự.'),
})
export type UpdateProfileInput = z.input<typeof updateProfileSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại.'),
    password: z.string().refine(isStrongPassword, 'Mật khẩu chưa đạt đủ các điều kiện bên dưới.'),
    confirm: z.string().min(1, 'Nhập lại mật khẩu.'),
  })
  .refine((d) => d.password === d.confirm, {
    path: ['confirm'],
    message: 'Mật khẩu xác nhận không khớp.',
  })
export type ChangePasswordInput = z.input<typeof changePasswordSchema>

// ---- members ----

export const appRoleSchema = z.enum(APP_ROLES)

export const createMemberSchema = z
  .object({
    name: z.string().trim().min(1, 'Nhập họ tên.').max(100),
    email,
    password: z.string().refine(isStrongPassword, 'Mật khẩu chưa đạt đủ các điều kiện bên dưới.'),
    confirm: z.string().min(1, 'Nhập lại mật khẩu.'),
    role: appRoleSchema,
  })
  .refine((d) => d.password === d.confirm, {
    path: ['confirm'],
    message: 'Mật khẩu xác nhận không khớp.',
  })
export type CreateMemberInput = z.input<typeof createMemberSchema>

export const setMemberRoleSchema = z.object({
  userId: z.string().min(1),
  role: appRoleSchema,
})
export type SetMemberRoleInput = z.input<typeof setMemberRoleSchema>

// ---- profile editor (Figma 06) ----

const key = z.string().regex(OBJECT_KEY_RE)
const imageKey = key.refine((k) => k.startsWith('image/'))
export const pdfFileSchema = z.object({
  pdfKey: key.refine((k) => k.startsWith('pdf/')),
  pdfName: z.string().trim().min(1).max(255),
  pdfSize: z.number().int().positive().max(MAX_PDF_BYTES),
  pageCount: z.number().int().min(0).max(2000),
})
export const imageKeySchema = imageKey

const website = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine((v) => !v || z.url().safeParse(v).success, 'Website không hợp lệ.')

/**
 * `hasPassword`: whether the profile already has a viewer password. The client passes what the
 * page loaded; the server passes what the database says, so it never trusts the browser's value.
 */
/** One hand-written "Mục lục" entry (1-based page). */
export const tocEntrySchema = z.object({
  page: z
    .number({ error: 'Nhập số trang.' })
    .int('Số trang phải là số nguyên.')
    .min(1, 'Trang bắt đầu từ 1.')
    .max(9999, 'Số trang quá lớn.'),
  title: z.string().trim().min(1, 'Nhập tiêu đề.').max(120, 'Tối đa 120 ký tự.'),
})
export type TocEntry = z.infer<typeof tocEntrySchema>

/** Profile.toc (Json) → entries; anything malformed reads as "no hand-written TOC". */
export const readToc = (json: unknown): TocEntry[] => {
  const parsed = z.array(tocEntrySchema).safeParse(json)
  return parsed.success ? parsed.data : []
}

/** `pageCount`: the PDF's pages, so a TOC entry can't point past the end (checked on both sides). */
export const profileSchema = (hasPassword: boolean, pageCount?: number) =>
  z
    .object({
      title: z.string().trim().min(1, 'Nhập tên hồ sơ.').max(160, 'Tối đa 160 ký tự.'),
      slug: z
        .string()
        .trim()
        .min(1, 'Nhập đường dẫn.')
        .max(80, 'Tối đa 80 ký tự.')
        .regex(SLUG_RE, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.'),
      description: z.string().trim().max(160, 'Tối đa 160 ký tự.'),
      language: z.enum(['vi', 'en']),
      phone: z
        .string()
        .trim()
        .max(40)
        .refine((v) => !v || /^[+\d][\d\s.()-]{5,}$/.test(v), 'Số điện thoại không hợp lệ.'),
      email: z
        .string()
        .trim()
        .pipe(z.union([z.literal(''), z.email('Email không hợp lệ.')])),
      zalo: z.string().trim().max(120),
      website,
      address: z.string().trim().max(200, 'Tối đa 200 ký tự.'),
      allowDownload: z.boolean(),
      allowIndexing: z.boolean(),
      passwordEnabled: z.boolean(),
      /** empty = keep the current password */
      password: z.string().max(100),
      coverKey: imageKey.nullable(),
      logoKey: imageKey.nullable(),
      file: pdfFileSchema.nullable(),
      /** empty = the PDF's own bookmarks / page headings */
      toc: z.array(tocEntrySchema).max(100, 'Tối đa 100 mục.'),
    })
    .superRefine((d, ctx) => {
      const pages = d.file?.pageCount ?? pageCount
      if (pages)
        d.toc.forEach((entry, i) => {
          if (entry.page > pages)
            ctx.addIssue({
              code: 'custom',
              path: ['toc', i, 'page'],
              message: `PDF chỉ có ${pages} trang.`,
            })
        })
      if (!d.passwordEnabled) return
      if (!d.password && !hasPassword)
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Đặt mật khẩu cho hồ sơ.' })
      else if (d.password && d.password.length < 4)
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: 'Mật khẩu hồ sơ tối thiểu 4 ký tự.',
        })
    })
export type ProfileInput = z.input<ReturnType<typeof profileSchema>>
