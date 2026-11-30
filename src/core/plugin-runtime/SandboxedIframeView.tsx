import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PluginPermission } from '@/core/plugin-api'
import { isRTL } from '@/core/i18n'
import { useTheme } from '@/core/hooks/use-theme'
import {
  buildPluginAssetUrl,
  createSandboxBridgeSession,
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
  '--shell',
  '--shell-foreground',
  '--canvas',
  '--canvas-foreground',
  '--brand',
  '--brand-foreground',
  '--brand-soft',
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
  const { i18n } = useTranslation()
  const { theme } = useTheme()
  const resolvedTheme = resolveThemeName(theme)

  const src = `${buildPluginAssetUrl(pluginId, entry)}?__instance=${encodeURIComponent(instanceId)}`

  const syncThemeAndLocaleToIframe = () => {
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
    targetWindow.postMessage(
      {
        __bridgeType: 'locale-sync',
        language: i18n.language,
        dir: isRTL(i18n.language) ? 'rtl' : 'ltr',
      },
      '*'
    )
  }

  useEffect(() => {
    syncThemeAndLocaleToIframe()
  })

  useEffect(() => {
    const session = createSandboxBridgeSession(
      pluginId,
      permissions,
      message => {
        iframeRef.current?.contentWindow?.postMessage(message, '*')
      }
    )

    const onMessage = (event: MessageEvent) => {
      const targetWindow = iframeRef.current?.contentWindow
      if (!targetWindow || event.source !== targetWindow) return

      const payload = event.data as RpcRequestPayload | undefined
      if (!payload || payload.__bridgeType !== 'rpc-request') return
      void session.handleMessage(payload)
    }

    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      session.dispose()
    }
  }, [pluginId, permissions])

  return (
    <iframe
      ref={iframeRef}
      title={`Plugin: ${pluginId}`}
      src={src}
      sandbox="allow-scripts allow-forms"
      onLoad={syncThemeAndLocaleToIframe}
      className="h-full w-full border-0 bg-transparent"
    />
  )
}
