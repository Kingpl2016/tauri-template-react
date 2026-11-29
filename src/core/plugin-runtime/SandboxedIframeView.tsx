import { useEffect, useId, useRef } from 'react'
import type { PluginPermission } from '@/core/plugin-api'
import { useTheme } from '@/core/hooks/use-theme'
import {
  buildPluginAssetUrl,
  handlePluginRpcRequest,
  type RpcRequestPayload,
} from './rpc-bridge'

interface SandboxedIframeViewProps {
  pluginId: string
  entry: string
  permissions?: PluginPermission[]
}

const THEME_CSS_VARS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--destructive',
  '--border',
  '--radius',
] as const

function readThemeVars(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement)
  const vars: Record<string, string> = {}
  for (const name of THEME_CSS_VARS) {
    const val = styles.getPropertyValue(name).trim()
    if (val) {
      vars[name] = val
    }
  }
  return vars
}

function resolveThemeName(theme: string): 'light' | 'dark' {
  if (theme === 'dark') return 'dark'
  if (theme === 'light') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/**
 * Renders an external `index.html` plugin inside a sandboxed iframe.
 * Automatically syncs host CSS theme variables and proxies `window.AppPlugin` RPC calls.
 */
export function SandboxedIframeView({
  pluginId,
  entry,
  permissions,
}: SandboxedIframeViewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const instanceId = useId()
  const { theme } = useTheme()
  const resolvedTheme = resolveThemeName(theme)

  const src = `${buildPluginAssetUrl(pluginId, entry)}?__instance=${encodeURIComponent(instanceId)}`

  const syncThemeToIframe = () => {
    const targetWindow = iframeRef.current?.contentWindow
    if (!targetWindow) return
    targetWindow.postMessage(
      {
        __bridgeType: 'theme-sync',
        theme: resolvedTheme,
        vars: readThemeVars(),
      },
      '*'
    )
  }

  useEffect(() => {
    syncThemeToIframe()
  })

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      const targetWindow = iframeRef.current?.contentWindow
      if (!targetWindow || event.source !== targetWindow) return

      const payload = event.data as RpcRequestPayload | undefined
      if (!payload || payload.__bridgeType !== 'rpc-request') return

      try {
        const result = await handlePluginRpcRequest(
          pluginId,
          permissions,
          payload
        )
        targetWindow.postMessage(
          { __bridgeType: 'rpc-response', id: payload.id, result },
          '*'
        )
      } catch (error) {
        targetWindow.postMessage(
          {
            __bridgeType: 'rpc-response',
            id: payload.id,
            error: error instanceof Error ? error.message : String(error),
          },
          '*'
        )
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [pluginId, permissions])

  return (
    <iframe
      ref={iframeRef}
      title={`Plugin: ${pluginId}`}
      src={src}
      sandbox="allow-scripts allow-forms"
      onLoad={syncThemeToIframe}
      className="h-full w-full border-0 bg-transparent"
    />
  )
}
