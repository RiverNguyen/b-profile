import { describe, expect, it } from 'vitest'

import {
  changePasswordSchema,
  createMemberSchema,
  fieldErrors,
  loginSchema,
  profileSchema,
  readToc,
  resetSchema,
  setMemberRoleSchema,
  updateProfileSchema,
} from '@/lib/admin/schemas'

const errs = (r: { success: boolean; error?: Parameters<typeof fieldErrors>[0] }) =>
  r.success ? {} : fieldErrors(r.error!)

describe('auth schemas', () => {
  it('normalises the email and requires a password', () => {
    const ok = loginSchema.safeParse({ email: '  An@Bateco.VN ', password: 'x', remember: false })
    expect(ok.success && ok.data.email).toBe('an@bateco.vn')
    expect(errs(loginSchema.safeParse({ email: 'nope', password: '', remember: true }))).toEqual({
      email: 'Email không hợp lệ.',
      password: 'Nhập mật khẩu.',
    })
  })

  it('reset: 6-digit code, strong password, matching confirm', () => {
    const base = { email: 'a@b.vn', otp: '123456', password: 'Bateco@2026', confirm: 'Bateco@2026' }
    expect(resetSchema.safeParse(base).success).toBe(true)
    expect(
      Object.keys(
        errs(resetSchema.safeParse({ ...base, otp: '12a4', password: 'weak', confirm: 'x' })),
      ),
    ).toEqual(['otp', 'password', 'confirm'])
    expect(errs(resetSchema.safeParse({ ...base, confirm: 'Bateco@2025' }))).toEqual({
      confirm: 'Mật khẩu xác nhận không khớp.',
    })
  })
})

describe('updateProfileSchema', () => {
  it('requires a non-empty name', () => {
    expect(updateProfileSchema.safeParse({ name: ' Giang ' }).success).toBe(true)
    expect(updateProfileSchema.safeParse({ name: ' Giang ' }).data?.name).toBe('Giang')
    expect(errs(updateProfileSchema.safeParse({ name: '  ' }))).toEqual({
      name: 'Nhập họ tên.',
    })
  })
})

describe('changePasswordSchema', () => {
  const base = {
    currentPassword: 'OldPass@1',
    password: 'Bateco@2026',
    confirm: 'Bateco@2026',
  }

  it('accepts a strong new password that matches confirm', () => {
    expect(changePasswordSchema.safeParse(base).success).toBe(true)
  })

  it('requires current password and matching confirm', () => {
    expect(
      Object.keys(
        errs(
          changePasswordSchema.safeParse({
            currentPassword: '',
            password: 'weak',
            confirm: 'x',
          }),
        ),
      ),
    ).toEqual(['currentPassword', 'password', 'confirm'])
    expect(errs(changePasswordSchema.safeParse({ ...base, confirm: 'Bateco@2025' }))).toEqual({
      confirm: 'Mật khẩu xác nhận không khớp.',
    })
  })
})

describe('createMemberSchema', () => {
  const base = {
    name: 'An Nguyen',
    email: '  An@Bateco.VN ',
    password: 'Bateco@2026',
    confirm: 'Bateco@2026',
    role: 'editor' as const,
  }

  it('normalises email and accepts admin|editor', () => {
    const ok = createMemberSchema.safeParse(base)
    expect(ok.success && ok.data.email).toBe('an@bateco.vn')
    expect(createMemberSchema.safeParse({ ...base, role: 'admin' }).success).toBe(true)
  })

  it('requires name, strong password, and a valid role', () => {
    // zod skips .refine while object fields are still invalid, so confirm mismatch shows separately
    expect(
      Object.keys(
        errs(
          createMemberSchema.safeParse({
            ...base,
            name: ' ',
            password: 'weak',
            confirm: 'x',
            role: 'viewer',
          }),
        ),
      ),
    ).toEqual(['name', 'password', 'role'])
    expect(errs(createMemberSchema.safeParse({ ...base, confirm: 'Bateco@2025' }))).toEqual({
      confirm: 'Mật khẩu xác nhận không khớp.',
    })
  })
})

describe('setMemberRoleSchema', () => {
  it('accepts admin|editor with a user id', () => {
    expect(setMemberRoleSchema.safeParse({ userId: 'u1', role: 'admin' }).success).toBe(true)
    expect(setMemberRoleSchema.safeParse({ userId: '', role: 'editor' }).success).toBe(false)
    expect(setMemberRoleSchema.safeParse({ userId: 'u1', role: 'viewer' }).success).toBe(false)
  })
})

describe('profileSchema', () => {
  const base = {
    title: 'Hồ sơ năng lực',
    slug: 'ho-so-nang-luc',
    description: '',
    language: 'vi' as const,
    phone: '',
    email: '',
    zalo: '',
    website: 'bateco.com.vn',
    address: '',
    allowDownload: false,
    allowIndexing: false,
    passwordEnabled: false,
    password: '',
    coverKey: null,
    logoKey: null,
    file: null,
    toc: [],
  }
  it('adds https:// to the website and accepts empty contacts', () => {
    const r = profileSchema(false).safeParse(base)
    expect(r.success && r.data.website).toBe('https://bateco.com.vn')
  })
  it('flags bad fields by name', () => {
    expect(
      errs(
        profileSchema(false).safeParse({
          ...base,
          title: ' ',
          slug: 'Có Dấu',
          email: 'x@',
          phone: 'abc',
        }),
      ),
    ).toEqual({
      title: 'Nhập tên hồ sơ.',
      slug: 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.',
      email: 'Email không hợp lệ.',
      phone: 'Số điện thoại không hợp lệ.',
    })
  })
  it('needs a viewer password only when none is stored yet', () => {
    const on = { ...base, passwordEnabled: true }
    expect(errs(profileSchema(false).safeParse(on))).toEqual({
      password: 'Đặt mật khẩu cho hồ sơ.',
    })
    expect(profileSchema(true).safeParse(on).success).toBe(true)
    expect(errs(profileSchema(true).safeParse({ ...on, password: 'abc' }))).toEqual({
      password: 'Mật khẩu hồ sơ tối thiểu 4 ký tự.',
    })
  })
  it('rejects object keys that did not come from the upload route', () => {
    expect(profileSchema(false).safeParse({ ...base, coverKey: '../../etc/passwd' }).success).toBe(
      false,
    )
  })
})

describe('profile TOC', () => {
  const base = {
    title: 'Hồ sơ năng lực',
    slug: 'ho-so',
    description: '',
    language: 'vi' as const,
    phone: '',
    email: '',
    zalo: '',
    website: '',
    address: '',
    allowDownload: false,
    allowIndexing: false,
    passwordEnabled: false,
    password: '',
    coverKey: null,
    logoKey: null,
    file: null,
  }
  const errs = (r: ReturnType<ReturnType<typeof profileSchema>['safeParse']>) =>
    r.success ? {} : fieldErrors(r.error)

  it('accepts entries within the PDF', () => {
    const r = profileSchema(false, 14).safeParse({
      ...base,
      toc: [{ page: 3, title: ' Thông tin chung ' }],
    })
    expect(r.success && r.data.toc).toEqual([{ page: 3, title: 'Thông tin chung' }])
  })
  it('rejects an empty title and a non-number', () => {
    expect(
      errs(
        profileSchema(false, 14).safeParse({
          ...base,
          toc: [
            { page: 2, title: '  ' },
            { page: Number.NaN, title: 'x' },
          ],
        }),
      ),
    ).toEqual({ 'toc.0.title': 'Nhập tiêu đề.', 'toc.1.page': 'Nhập số trang.' })
  })
  // zod skips the object-level check while a field is still invalid, so this one shows next
  it('rejects a page past the end of the PDF', () => {
    expect(
      errs(profileSchema(false, 14).safeParse({ ...base, toc: [{ page: 15, title: 'Cuối' }] })),
    ).toEqual({ 'toc.0.page': 'PDF chỉ có 14 trang.' })
  })
  it('checks against a replacement PDF when one is pending', () => {
    const file = {
      pdfKey: 'pdf/00000000-0000-0000-0000-000000000000.pdf',
      pdfName: 'a.pdf',
      pdfSize: 1,
      pageCount: 20,
    }
    expect(
      profileSchema(false, 14).safeParse({ ...base, file, toc: [{ page: 18, title: 'Phụ lục' }] })
        .success,
    ).toBe(true)
  })
  it('reads malformed stored JSON as no TOC', () => {
    expect(readToc(null)).toEqual([])
    expect(readToc([{ page: 'x' }])).toEqual([])
    expect(readToc([{ page: 2, title: 'A' }])).toEqual([{ page: 2, title: 'A' }])
  })
})
