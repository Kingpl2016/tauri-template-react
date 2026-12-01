import {
  getThemePack,
  MONO_FONT_STACKS,
  UI_FONT_STACKS,
  WALLPAPER_PRESETS,
} from './presets'
import {
  isValidBackgroundSource,
  isValidHexColor,
  type MotionSpeed,
  type PersonalizationConfig,
  type ThemePaletteTokens,
} from './types'

export const PERSONALIZATION_STYLE_ID = 'app-personalization-overrides'

const MOTION_DURATION_MS: Record<MotionSpeed, number> = {
  slow: 260,
  normal: 150,
  fast: 85,
}

const TOKEN_TO_CSS_VAR: Record<keyof ThemePaletteTokens, string> = {
  background: '--background',
  foreground: '--foreground',
  shell: '--shell',
  shellForeground: '--shell-foreground',
  canvas: '--canvas',
  canvasForeground: '--canvas-foreground',
  card: '--card',
  cardForeground: '--card-foreground',
  popover: '--popover',
  popoverForeground: '--popover-foreground',
  muted: '--muted',
  mutedForeground: '--muted-foreground',
  accent: '--accent',
  accentForeground: '--accent-foreground',
  border: '--border',
  brand: '--brand',
}

function buildTokenDeclarations(
  tokens: Partial<ThemePaletteTokens>,
  customAccentHex: string | null,
  isDark: boolean
): string[] {
  const lines: string[] = []
  for (const [key, value] of Object.entries(tokens)) {
    if (!value) continue
    const cssVar = TOKEN_TO_CSS_VAR[key as keyof ThemePaletteTokens]
    if (cssVar) {
      lines.push(`  ${cssVar}: ${value};`)
    }
  }

  const effectiveBrand =
    customAccentHex && isValidHexColor(customAccentHex)
      ? customAccentHex
      : tokens.brand

  if (effectiveBrand) {
    const softMix = isDark ? '18%' : '12%'
    const ringMix = isDark ? '55%' : '50%'
    lines.push(`  --brand: ${effectiveBrand};`)
    lines.push(
      `  --brand-soft: color-mix(in oklch, ${effectiveBrand} ${softMix}, transparent);`
    )
    lines.push(
      `  --ring: color-mix(in oklch, ${effectiveBrand} ${ringMix}, transparent);`
    )
  }

  return lines
}

function sanitizeFontFamilyName(raw: string): string {
  return raw.replace(/[;{}\n\r"']/g, '').trim()
}

export function resolveBackgroundCss(source: string | null): string | null {
  if (!source || !isValidBackgroundSource(source)) return null
  if (source.startsWith('preset:')) {
    const id = source.slice('preset:'.length)
    const preset = WALLPAPER_PRESETS.find(item => item.id === id)
    return preset ? preset.cssImage : null
  }
  return `url("${source}")`
}

let lastAppliedZoom = 1

async function applyWebviewZoom(scale: number): Promise<void> {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return
  }
  if (Math.abs(scale - lastAppliedZoom) < 0.001) return
  lastAppliedZoom = scale
  try {
    const { getCurrentWebview } = await import('@tauri-apps/api/webview')
    await getCurrentWebview().setZoom(scale)
  } catch {
    // Ignore when capability is unavailable in test/browser harnesses
  }
}

export function buildPersonalizationCss(config: PersonalizationConfig): string {
  const pack = getThemePack(config.themePack)
  const uiPreset =
    UI_FONT_STACKS[config.uiFont]?.stack ?? UI_FONT_STACKS.system.stack
  const monoPreset =
    MONO_FONT_STACKS[config.monoFont]?.stack ??
    MONO_FONT_STACKS['system-mono'].stack

  const customUi = sanitizeFontFamilyName(config.customUiFont)
  const customMono = sanitizeFontFamilyName(config.customMonoFont)
  const uiFont = customUi ? `'${customUi}', ${uiPreset}` : uiPreset
  const monoFont = customMono ? `'${customMono}', ${monoPreset}` : monoPreset
  const durationMs = MOTION_DURATION_MS[config.motionSpeed] ?? 150
  const backgroundCss = resolveBackgroundCss(config.backgroundImage)

  const rootLines: string[] = [
    `  --radius: ${config.borderRadiusPx}px;`,
    `  --app-font-sans: ${uiFont};`,
    `  --app-font-mono: ${monoFont};`,
    `  --app-line-height: ${config.lineHeightScale};`,
    `  --app-letter-spacing: ${config.letterSpacingEm}em;`,
    `  --app-glass-blur: ${config.glassBlur}px;`,
    `  --app-surface-opacity: ${Math.round(config.surfaceOpacity * 100)}%;`,
    `  --default-transition-duration: ${durationMs}ms;`,
    `  --tw-duration: ${durationMs}ms;`,
    `  --app-bg-dim: ${config.backgroundDim};`,
    `  --app-bg-blur: ${config.backgroundBlur}px;`,
    `  font-size: ${config.fontSizePx}px;`,
    ...buildTokenDeclarations(pack.light, config.customAccentHex, false),
  ]

  if (backgroundCss) {
    rootLines.push(`  --app-bg-image: ${backgroundCss};`)
  }

  const darkLines = buildTokenDeclarations(
    pack.dark,
    config.customAccentHex,
    true
  )

  const blocks: string[] = [
    `:root {\n${rootLines.join('\n')}\n}`,
    `code, pre, kbd, .font-mono {\n  font-family: var(--app-font-mono);\n}`,
  ]
  if (darkLines.length > 0) {
    blocks.push(`.dark {\n${darkLines.join('\n')}\n}`)
  }
  return blocks.join('\n\n')
}

export function applyPersonalizationToDocument(
  config: PersonalizationConfig
): void {
  if (typeof document === 'undefined') return

  let styleEl = document.getElementById(
    PERSONALIZATION_STYLE_ID
  ) as HTMLStyleElement | null
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = PERSONALIZATION_STYLE_ID
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = buildPersonalizationCss(config)

  const root = document.documentElement
  root.dataset.surfaceStyle = config.surfaceStyle
  root.dataset.shadowLevel = config.shadowLevel
  root.dataset.borderContrast = config.borderContrast
  root.dataset.codeLigatures = String(config.codeLigatures)
  root.dataset.motionSpeed = config.motionSpeed

  if (resolveBackgroundCss(config.backgroundImage)) {
    root.dataset.wallpaper = 'true'
  } else {
    delete root.dataset.wallpaper
  }

  if (config.reducedMotion) {
    root.dataset.reducedMotion = 'true'
  } else {
    delete root.dataset.reducedMotion
  }

  void applyWebviewZoom(config.uiScale)
}

export function clearPersonalizationFromDocument(): void {
  if (typeof document === 'undefined') return
  const styleEl = document.getElementById(PERSONALIZATION_STYLE_ID)
  styleEl?.remove()
  const root = document.documentElement
  delete root.dataset.reducedMotion
  delete root.dataset.surfaceStyle
  delete root.dataset.shadowLevel
  delete root.dataset.borderContrast
  delete root.dataset.codeLigatures
  delete root.dataset.motionSpeed
  delete root.dataset.wallpaper
  void applyWebviewZoom(1)
}
