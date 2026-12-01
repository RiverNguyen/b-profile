/** Strong admin password: shared by the form (live checklist) and the server action (enforced). */
export const PASSWORD_RULES = [
  { id: 'length', label: 'Tối thiểu 8 ký tự', test: (p: string) => [...p].length >= 8 },
  // \p{Lu}: Vietnamese capitals (Đ, Ấ…) count too
  { id: 'upper', label: 'Ít nhất 1 chữ viết hoa', test: (p: string) => /\p{Lu}/u.test(p) },
  {
    id: 'special',
    label: 'Ít nhất 1 ký tự đặc biệt (!@#$…)',
    test: (p: string) => /[^\p{L}\p{N}\s]/u.test(p),
  },
] as const

export const isStrongPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p))
