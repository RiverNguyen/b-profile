/** "Hồ sơ năng lực 2026" → "ho-so-nang-luc-2026" (Vietnamese marks and đ folded). */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
