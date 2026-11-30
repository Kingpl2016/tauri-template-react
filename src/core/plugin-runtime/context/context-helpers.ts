import { createElement } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { CommandContext } from '@/core/commands/types'
import { notify } from '@/core/tauri/notifications'
import { useUIStore } from '@/core/store/ui-store'
import type {
  Disposer,
  PluginMountFn,
  PluginPageHandle,
  PluginPageOptions,
  PluginPageTarget,
  PluginPermission,
  PluginReactComponent,
  PluginRuntimeType,
  PluginView,
} from '@/core/plugin-api'
import { NativeMountHost } from '../NativeMountHost'

export interface PluginBridgeEnv {
  pluginId: string
  declared: readonly PluginPermission[] | undefined
  runtime: PluginRuntimeType
  nextKey: (prefix: string) => string
  track: (dispose: Disposer) => Disposer
}

function isLikelyReactClass(view: unknown): boolean {
  return Boolean(
    typeof view === 'function' &&
    (view as { prototype?: { isReactComponent?: unknown } }).prototype
      ?.isReactComponent
  )
}

export function toReactComponent(
  view: PluginView,
  runtime: PluginRuntimeType,
  forceMount: boolean
): PluginReactComponent {
  if (forceMount || (runtime === 'esm' && !isLikelyReactClass(view))) {
    const mountFn = view as PluginMountFn
    return function MountedPluginView() {
      return createElement(NativeMountHost, { mountFn })
    }
  }
  return view as PluginReactComponent
}

export function buildCommandContext(): CommandContext {
  return {
    openPreferences: () => useUIStore.getState().setPreferencesOpen(true),
    showToast: (message, type = 'info') => {
      void notify(message, undefined, { type })
    },
  }
}

export function createPluginPageHandles(params: {
  baseId: string
  title: string
  titleKey?: string
  icon?: LucideIcon
  order?: number
  mainView?: PluginView
  inspectorView?: PluginView
  registerNamedPage: (
    target: PluginPageTarget,
    options: PluginPageOptions
  ) => PluginPageHandle
}): {
  mainHandle: PluginPageHandle | null
  inspectorHandle: PluginPageHandle | null
} {
  const {
    baseId,
    title,
    titleKey,
    icon,
    order,
    mainView,
    inspectorView,
    registerNamedPage,
  } = params

  const mainHandle = mainView
    ? registerNamedPage('main-content', {
        id: `${baseId}:main`,
        title,
        titleKey,
        icon,
        view: mainView,
        order,
      })
    : null

  const inspectorHandle = inspectorView
    ? registerNamedPage('right-sidebar', {
        id: `${baseId}:inspector`,
        title,
        titleKey,
        icon,
        view: inspectorView,
        order,
      })
    : null

  return { mainHandle, inspectorHandle }
}
