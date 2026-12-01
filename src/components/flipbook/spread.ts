/** Pages visible at a page-flip index (0-based) with `showCover`: the cover and a trailing even page stand alone. */
export function getSpread(index: number, total: number, portrait: boolean): number[] {
  if (total === 0) return []
  if (portrait || index === 0) return [index]
  const left = index % 2 === 1 ? index : index - 1
  return left + 1 < total ? [left, left + 1] : [left]
}

/** Which halves of the book hold paper: the cover only fills the right, a trailing even page the left. */
export function getHalves(index: number, total: number, portrait: boolean) {
  const spread = getSpread(index, total, portrait)
  if (portrait || spread.length === 0) return { left: true, right: true }
  return { left: spread[0] !== 0, right: spread.length === 2 || spread[0] === 0 }
}

/** "8–9 / 14" style label (1-based). */
export function formatSpread(spread: number[], total: number): string {
  if (spread.length === 0) return '— / —'
  return `${spread.map((i) => i + 1).join('–')} / ${total}`
}
