import { getThemePack, MONO_FONT_STACKS, UI_FONT_STACKS } from './presets'
import {
  isValidHexColor,
  type PersonalizationConfig,
  type ThemePaletteTokens,
} from './types'

export const PERSONALIZATION_STYLE_ID = 'app-personalization-overrides'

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

  const rootLines: string[] = [
    `  --radius: ${config.borderRadiusPx}px;`,
    `  --app-font-sans: ${uiFont};`,
    `  --app-font-mono: ${monoFont};`,
    `  --app-line-height: ${config.lineHeightScale};`,
    `  font-size: ${config.fontSizePx}px;`,
    ...buildTokenDeclarations(pack.light, config.customAccentHex, false),
  ]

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
  if (config.reducedMotion) {
    root.dataset.reducedMotion = 'true'
  } else {
    delete root.dataset.reducedMotion
  }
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
}
