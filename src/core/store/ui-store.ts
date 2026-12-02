import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { createAppearanceSlice } from './ui/slices/appearance-slice'
import { createContextMenuSlice } from './ui/slices/context-menu-slice'
import { createDockSlice } from './ui/slices/dock-slice'
import { createLayoutSlice } from './ui/slices/layout-slice'
import { createModalSlice } from './ui/slices/modal-slice'
import { createWindowSlice } from './ui/slices/window-slice'
import type { UIState } from './ui/types'

export type {
  AccentColor,
  ActivitySection,
  CanvasStyle,
  ResolvedContextMenuActionItem,
  ResolvedContextMenuEntry,
  RightDockPaneInstance,
  UIDensity,
} from './ui/types'
export type { FloatingWindowRect } from './ui/window-geometry'
export { MAX_BOTTOM_SPLIT_PANES } from './ui/slices/dock-slice'

export const BUILTIN_OUTPUT_PAGE_KEY = 'builtin:output'

export const useUIStore = create<UIState>()(
  devtools(
    (...args) => ({
      ...createLayoutSlice(...args),
      ...createDockSlice(...args),
      ...createAppearanceSlice(...args),
      ...createModalSlice(...args),
      ...createWindowSlice(...args),
      ...createContextMenuSlice(...args),
    }),
    {
      name: 'ui-store',
    }
  )
)
