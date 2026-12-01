import type { PluginWindowPlacement, PluginWindowSize } from '@/core/plugin-api'

export interface FloatingWindowRect {
  x: number
  y: number
  width: number
  height: number
}

/** Usable area for floating windows (below the title bar, above the status bar) */
export interface WindowViewport {
  width: number
  top: number
  bottom: number
}

export const WINDOW_EDGE_MARGIN = 8
const TITLE_BAR_INSET = 40
const STATUS_BAR_INSET = 24
const CASCADE_STEP = 28

export function getWindowViewport(): WindowViewport {
  if (typeof window === 'undefined') {
    return { width: 1280, top: TITLE_BAR_INSET, bottom: 800 - STATUS_BAR_INSET }
  }
  return {
    width: window.innerWidth,
    top: TITLE_BAR_INSET,
    bottom: window.innerHeight - STATUS_BAR_INSET,
  }
}

/** Constrain a rect so the whole window stays inside the usable viewport */
export function clampWindowRect(
  rect: FloatingWindowRect,
  minSize: PluginWindowSize,
  viewport: WindowViewport
): FloatingWindowRect {
  const maxWidth = Math.max(160, viewport.width - WINDOW_EDGE_MARGIN * 2)
  const maxHeight = Math.max(
    120,
    viewport.bottom - viewport.top - WINDOW_EDGE_MARGIN * 2
  )
  const width = Math.min(maxWidth, Math.max(minSize.width, rect.width))
  const height = Math.min(maxHeight, Math.max(minSize.height, rect.height))
  const minX = WINDOW_EDGE_MARGIN
  const maxX = viewport.width - width - WINDOW_EDGE_MARGIN
  const minY = viewport.top + WINDOW_EDGE_MARGIN
  const maxY = viewport.bottom - height - WINDOW_EDGE_MARGIN
  return {
    width: Math.round(width),
    height: Math.round(height),
    x: Math.round(Math.min(Math.max(rect.x, minX), Math.max(minX, maxX))),
    y: Math.round(Math.min(Math.max(rect.y, minY), Math.max(minY, maxY))),
  }
}

/** Compute the first-open rect for a window without remembered geometry */
export function computeInitialWindowRect(
  size: PluginWindowSize,
  minSize: PluginWindowSize,
  placement: PluginWindowPlacement,
  viewport: WindowViewport,
  cascadeIndex = 0
): FloatingWindowRect {
  const offset = cascadeIndex * CASCADE_STEP
  const areaHeight = viewport.bottom - viewport.top
  const base: FloatingWindowRect =
    placement === 'right'
      ? {
          width: size.width,
          height: size.height,
          x: viewport.width - size.width - WINDOW_EDGE_MARGIN * 2 - offset,
          y: viewport.top + WINDOW_EDGE_MARGIN * 2 + offset,
        }
      : {
          width: size.width,
          height: size.height,
          x: (viewport.width - size.width) / 2 + offset,
          y: viewport.top + (areaHeight - size.height) / 2 + offset,
        }
  return clampWindowRect(base, minSize, viewport)
}

/** Rect used while a window is maximized */
export function getMaximizedWindowRect(
  viewport: WindowViewport
): FloatingWindowRect {
  return {
    x: WINDOW_EDGE_MARGIN,
    y: viewport.top + WINDOW_EDGE_MARGIN,
    width: viewport.width - WINDOW_EDGE_MARGIN * 2,
    height: viewport.bottom - viewport.top - WINDOW_EDGE_MARGIN * 2,
  }
}

export function isValidWindowRect(value: unknown): value is FloatingWindowRect {
  if (!value || typeof value !== 'object') return false
  const rect = value as Record<string, unknown>
  return ['x', 'y', 'width', 'height'].every(
    key => typeof rect[key] === 'number' && Number.isFinite(rect[key])
  )
}
