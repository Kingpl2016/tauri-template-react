import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PluginPermission } from '@/core/plugin-api'
import { isRTL } from '@/core/i18n'
import { useResolvedTheme } from '@/core/hooks/use-theme'
import { useUIStore } from '@/core/store/ui-store'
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

function postThemeAndLocaleToIframe(
  iframe: HTMLIFrameElement | null,
  resolvedTheme: 'light' | 'dark',
  language: string
) {
  const targetWindow = iframe?.contentWindow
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
      language,
      dir: isRTL(language) ? 'rtl' : 'ltr',
    },
    '*'
  )
}

export function SandboxedIframeView({
  pluginId,
  entry,
  permissions,
}: SandboxedIframeViewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const instanceId = useId()
  const { i18n } = useTranslation()
  const resolvedTheme = useResolvedTheme()
  const accentColor = useUIStore(state => state.accentColor)
  const uiDensity = useUIStore(state => state.uiDensity)

  const src = `${buildPluginAssetUrl(pluginId, entry)}?__instance=${encodeURIComponent(instanceId)}`

  useEffect(() => {
    void accentColor
    void uiDensity
    postThemeAndLocaleToIframe(iframeRef.current, resolvedTheme, i18n.language)
  }, [resolvedTheme, i18n.language, accentColor, uiDensity])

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
      data-sandbox-instance={instanceId}
      title={`Plugin: ${pluginId}`}
      src={src}
      sandbox="allow-scripts allow-forms"
      onLoad={() =>
        postThemeAndLocaleToIframe(
          iframeRef.current,
          resolvedTheme,
          i18n.language
        )
      }
      className="h-full w-full border-0 bg-transparent"
    />
  )
}
