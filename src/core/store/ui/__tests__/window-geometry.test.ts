import { describe, expect, it } from 'vitest'
import {
  clampWindowRect,
  computeInitialWindowRect,
  getMaximizedWindowRect,
  isValidWindowRect,
  WINDOW_EDGE_MARGIN,
} from '../window-geometry'

const VIEWPORT = { width: 1280, top: 40, bottom: 776 }

describe('window-geometry helpers', () => {
  it('centers initial window rect and applies cascade offset', () => {
    const first = computeInitialWindowRect(
      { width: 600, height: 400 },
      { width: 320, height: 240 },
      'center',
      VIEWPORT,
      0
    )
    expect(first).toEqual({ x: 340, y: 208, width: 600, height: 400 })

    const cascaded = computeInitialWindowRect(
      { width: 600, height: 400 },
      { width: 320, height: 240 },
      'center',
      VIEWPORT,
      1
    )
    expect(cascaded.x).toBeGreaterThan(first.x)
    expect(cascaded.y).toBeGreaterThan(first.y)
  })

  it('places right-aligned windows near the right edge', () => {
    const rect = computeInitialWindowRect(
      { width: 440, height: 600 },
      { width: 320, height: 240 },
      'right',
      VIEWPORT,
      0
    )
    expect(rect.x).toBe(1280 - 440 - WINDOW_EDGE_MARGIN * 2)
    expect(rect.y).toBe(VIEWPORT.top + WINDOW_EDGE_MARGIN * 2)
  })

  it('clamps oversized or off-screen rects inside viewport bounds', () => {
    const clamped = clampWindowRect(
      { x: -200, y: 900, width: 2000, height: 1200 },
      { width: 320, height: 240 },
      VIEWPORT
    )
    expect(clamped.x).toBe(WINDOW_EDGE_MARGIN)
    expect(clamped.y).toBe(VIEWPORT.top + WINDOW_EDGE_MARGIN)
    expect(clamped.width).toBe(VIEWPORT.width - WINDOW_EDGE_MARGIN * 2)
    expect(clamped.height).toBe(
      VIEWPORT.bottom - VIEWPORT.top - WINDOW_EDGE_MARGIN * 2
    )
  })

  it('computes maximized rect and validates persisted rects', () => {
    const max = getMaximizedWindowRect(VIEWPORT)
    expect(max).toEqual({
      x: WINDOW_EDGE_MARGIN,
      y: VIEWPORT.top + WINDOW_EDGE_MARGIN,
      width: 1280 - WINDOW_EDGE_MARGIN * 2,
      height: 736 - WINDOW_EDGE_MARGIN * 2,
    })
    expect(isValidWindowRect(max)).toBe(true)
    expect(isValidWindowRect({ x: 0, y: 0, width: NaN, height: 100 })).toBe(
      false
    )
    expect(isValidWindowRect(null)).toBe(false)
  })
})
