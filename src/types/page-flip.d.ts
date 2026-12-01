// page-flip ships no typings; only the API this app uses.
declare module 'page-flip' {
  export type FlipSettings = {
    width: number
    height: number
    size?: 'fixed' | 'stretch'
    startPage?: number
    showCover?: boolean
    usePortrait?: boolean
    maxShadowOpacity?: number
    flippingTime?: number
    mobileScrollSupport?: boolean
    drawShadow?: boolean
    showPageCorners?: boolean
  }

  export type FlipEvent = { data: unknown; object: PageFlip }

  export class PageFlip {
    constructor(element: HTMLElement, settings: FlipSettings)
    loadFromHTML(items: HTMLElement[] | NodeListOf<HTMLElement>): void
    on(
      event: 'flip' | 'changeOrientation' | 'changeState' | 'init' | 'update',
      cb: (e: FlipEvent) => void,
    ): this
    flip(page: number, corner?: 'top' | 'bottom'): void
    flipNext(corner?: 'top' | 'bottom'): void
    flipPrev(corner?: 'top' | 'bottom'): void
    turnToPage(page: number): void
    getCurrentPageIndex(): number
    getPageCount(): number
    getPageCollection(): { getPages(): { setDensity(density: 'soft' | 'hard'): void }[] }
    destroy(): void
  }
}
