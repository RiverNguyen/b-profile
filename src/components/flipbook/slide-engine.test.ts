// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { createSlideEngine } from '@/components/flipbook/slide-engine'

const setup = (start = 0) => {
  const host = document.createElement('div')
  const pages = Array.from({ length: 4 }, (_, i) => {
    const el = document.createElement('div')
    el.textContent = `p${i}`
    return el
  })
  const flip = vi.fn()
  const engine = createSlideEngine(host, pages, start, { flip, state: vi.fn() })
  return { host, engine, flip, shown: () => host.textContent }
}

describe('createSlideEngine', () => {
  it('shows only the start page', () => {
    const { shown, engine } = setup(2)
    expect(shown()).toBe('p2')
    expect(engine.getCurrentPageIndex()).toBe(2)
  })

  it('turns forward and back, and stops at both ends', () => {
    const { engine, flip, shown } = setup(0)
    engine.flipPrev()
    expect(flip).not.toHaveBeenCalled()
    engine.flipNext()
    engine.flipNext()
    expect(shown()).toBe('p2')
    engine.turnToPage(3)
    engine.flipNext()
    expect(engine.getCurrentPageIndex()).toBe(3)
    expect(flip.mock.calls.map((c) => c[0])).toEqual([1, 2, 3])
  })

  it('turns on a horizontal swipe', () => {
    const { host, engine } = setup(1)
    const at = (type: string, clientX: number) =>
      host.dispatchEvent(Object.assign(new Event(type), { clientX }))
    at('pointerdown', 300)
    at('pointerup', 200) // dragged left: next page
    expect(engine.getCurrentPageIndex()).toBe(2)
    at('pointerdown', 300)
    at('pointerup', 290) // too short: no turn
    expect(engine.getCurrentPageIndex()).toBe(2)
  })
})
