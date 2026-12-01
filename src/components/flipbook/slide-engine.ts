/**
 * One-page mode: page-flip's curl folds a lone page over itself, which reads as a glitch. Here the
 * page slides and fades instead. Same calls the reader makes on page-flip, so it swaps in for it.
 */
export type Engine = {
  flip(page: number): void
  turnToPage(page: number): void
  flipNext(): void
  flipPrev(): void
  getCurrentPageIndex(): number
  destroy(): void
}

type State = 'read' | 'flipping'

const DURATION = 360
const EASE = 'cubic-bezier(0.32,0.72,0,1)'
const SWIPE_PX = 40

export function createSlideEngine(
  host: HTMLElement,
  pages: HTMLElement[],
  start: number,
  on: { flip: (page: number) => void; state: (state: State) => void },
  reducedMotion = false,
): Engine {
  let current = Math.min(Math.max(start, 0), pages.length - 1)
  const frame = (el: HTMLElement) => {
    el.style.position = 'absolute'
    el.style.inset = '0'
    return el
  }
  pages.forEach(frame)
  host.style.position = 'relative'
  host.style.overflow = 'hidden'
  host.replaceChildren(pages[current])

  const show = (target: number, animate: boolean) => {
    if (target < 0 || target >= pages.length || target === current) return
    const dir = target > current ? 1 : -1
    const from = pages[current]
    const to = pages[target]
    current = target
    host.append(to)
    on.flip(current)
    // jsdom and old browsers have no Element.animate: swap without motion
    if (!animate || reducedMotion || typeof to.animate !== 'function') {
      from.remove()
      on.state('read')
      return
    }
    on.state('flipping')
    const timing = { duration: DURATION, easing: EASE }
    from.animate(
      [
        { transform: 'translateX(0)', opacity: 1 },
        { transform: `translateX(${-dir * 18}%)`, opacity: 0 },
      ],
      timing,
    )
    to.animate(
      [
        { transform: `translateX(${dir * 18}%)`, opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      timing,
    ).onfinish = () => {
      // a newer turn may already have replaced `from`
      if (pages[current] !== from) from.remove()
      on.state('read')
    }
  }

  // swipe left/right (touch or mouse drag)
  let downX: number | null = null
  const down = (e: PointerEvent) => void (downX = e.clientX)
  const up = (e: PointerEvent) => {
    if (downX === null) return
    const dx = e.clientX - downX
    downX = null
    if (Math.abs(dx) >= SWIPE_PX) show(current + (dx < 0 ? 1 : -1), true)
  }
  host.addEventListener('pointerdown', down)
  host.addEventListener('pointerup', up)

  return {
    flip: (page) => show(page, Math.abs(page - current) <= 2),
    turnToPage: (page) => show(page, false),
    flipNext: () => show(current + 1, true),
    flipPrev: () => show(current - 1, true),
    getCurrentPageIndex: () => current,
    destroy: () => {
      host.removeEventListener('pointerdown', down)
      host.removeEventListener('pointerup', up)
      host.replaceChildren()
    },
  }
}
