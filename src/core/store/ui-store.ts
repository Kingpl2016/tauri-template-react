import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { createAppearanceSlice } from './ui/slices/appearance-slice'
import { createDockSlice } from './ui/slices/dock-slice'
import { createLayoutSlice } from './ui/slices/layout-slice'
import { createModalSlice } from './ui/slices/modal-slice'
import type { UIState } from './ui/types'

export type {
  AccentColor,
  ActivitySection,
  CanvasStyle,
  RightDockPaneInstance,
  UIDensity,
} from './ui/types'
export { MAX_BOTTOM_SPLIT_PANES } from './ui/slices/dock-slice'

export const BUILTIN_OUTPUT_PAGE_KEY = 'builtin:output'

export const useUIStore = create<UIState>()(
  devtools(
    (...args) => ({
      ...createLayoutSlice(...args),
      ...createDockSlice(...args),
      ...createAppearanceSlice(...args),
      ...createModalSlice(...args),
    }),
    {
      name: 'ui-store',
    }
  )
)
