export type ThemePackId =
  | 'default'
  | 'vscode'
  | 'tokyo-night'
  | 'catppuccin'
  | 'nord'
  | 'rose-pine'
  | 'linear'
  | 'warm-paper'

export type FontFamilyPreset = 'system' | 'inter' | 'humanist' | 'serif'
export type MonoFontPreset = 'system-mono' | 'jetbrains' | 'fira' | 'cascadia'
export type SurfaceStyle = 'solid' | 'glass' | 'bordered'
export type ShadowLevel = 'none' | 'subtle' | 'elevated'
export type BorderContrast = 'soft' | 'normal' | 'strong'

export interface PersonalizationConfig {
  version: 1
  themePack: ThemePackId
  /** Optional custom HEX brand color (e.g. "#0ea5e9"). Null uses theme pack brand color. */
  customAccentHex: string | null
  uiFont: FontFamilyPreset
  monoFont: MonoFontPreset
  /** Optional custom UI font family name prepended before the preset stack */
  customUiFont: string
  /** Optional custom monospace font family name prepended before the preset stack */
  customMonoFont: string
  /** Root font size in px (12..18, default 15) */
  fontSizePx: number
  /** Body line-height multiplier (1.3..1.8, default 1.55) */
  lineHeightScale: number
  /** Component border radius in px (0..16, default 10) */
  borderRadiusPx: number
  /** Surface material treatment */
  surfaceStyle: SurfaceStyle
  /** Elevation / shadow strength */
  shadowLevel: ShadowLevel
  /** Border visibility / contrast level */
  borderContrast: BorderContrast
  /** Disable non-essential transitions and animations */
  reducedMotion: boolean
}

export interface ThemePaletteTokens {
  background: string
  foreground: string
  shell: string
  shellForeground: string
  canvas: string
  canvasForeground: string
  card: string
  cardForeground: string
  popover: string
  popoverForeground: string
  muted: string
  mutedForeground: string
  accent: string
  accentForeground: string
  border: string
  brand: string
}

export interface ThemePackDefinition {
  id: ThemePackId
  name: string
  nameZh: string
  previewSwatches: readonly [string, string, string]
  light: Partial<ThemePaletteTokens>
  dark: Partial<ThemePaletteTokens>
}

export const DEFAULT_PERSONALIZATION_CONFIG: PersonalizationConfig = {
  version: 1,
  themePack: 'default',
  customAccentHex: null,
  uiFont: 'system',
  monoFont: 'system-mono',
  customUiFont: '',
  customMonoFont: '',
  fontSizePx: 15,
  lineHeightScale: 1.55,
  borderRadiusPx: 10,
  surfaceStyle: 'solid',
  shadowLevel: 'subtle',
  borderContrast: 'normal',
  reducedMotion: false,
}

const VALID_THEME_PACKS = new Set<ThemePackId>([
  'default',
  'vscode',
  'tokyo-night',
  'catppuccin',
  'nord',
  'rose-pine',
  'linear',
  'warm-paper',
])
const VALID_UI_FONTS = new Set<FontFamilyPreset>([
  'system',
  'inter',
  'humanist',
  'serif',
])
const VALID_MONO_FONTS = new Set<MonoFontPreset>([
  'system-mono',
  'jetbrains',
  'fira',
  'cascadia',
])
const VALID_SURFACE_STYLES = new Set<SurfaceStyle>([
  'solid',
  'glass',
  'bordered',
])
const VALID_SHADOW_LEVELS = new Set<ShadowLevel>(['none', 'subtle', 'elevated'])
const VALID_BORDER_CONTRASTS = new Set<BorderContrast>([
  'soft',
  'normal',
  'strong',
])
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim())
}

export function normalizePersonalizationConfig(
  raw: unknown
): PersonalizationConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PERSONALIZATION_CONFIG }
  }
  const obj = raw as Record<string, unknown>
  const rawHex =
    typeof obj.customAccentHex === 'string' ? obj.customAccentHex.trim() : null
  const fontSize =
    typeof obj.fontSizePx === 'number' && Number.isFinite(obj.fontSizePx)
      ? Math.min(18, Math.max(12, Math.round(obj.fontSizePx)))
      : DEFAULT_PERSONALIZATION_CONFIG.fontSizePx
  const radius =
    typeof obj.borderRadiusPx === 'number' &&
    Number.isFinite(obj.borderRadiusPx)
      ? Math.min(16, Math.max(0, Math.round(obj.borderRadiusPx)))
      : DEFAULT_PERSONALIZATION_CONFIG.borderRadiusPx
  const rawLineHeight =
    typeof obj.lineHeightScale === 'number' &&
    Number.isFinite(obj.lineHeightScale)
      ? Math.min(1.8, Math.max(1.3, Math.round(obj.lineHeightScale * 20) / 20))
      : DEFAULT_PERSONALIZATION_CONFIG.lineHeightScale

  return {
    version: 1,
    themePack: VALID_THEME_PACKS.has(obj.themePack as ThemePackId)
      ? (obj.themePack as ThemePackId)
      : DEFAULT_PERSONALIZATION_CONFIG.themePack,
    customAccentHex: rawHex && isValidHexColor(rawHex) ? rawHex : null,
    uiFont: VALID_UI_FONTS.has(obj.uiFont as FontFamilyPreset)
      ? (obj.uiFont as FontFamilyPreset)
      : DEFAULT_PERSONALIZATION_CONFIG.uiFont,
    monoFont: VALID_MONO_FONTS.has(obj.monoFont as MonoFontPreset)
      ? (obj.monoFont as MonoFontPreset)
      : DEFAULT_PERSONALIZATION_CONFIG.monoFont,
    customUiFont:
      typeof obj.customUiFont === 'string'
        ? obj.customUiFont.trim().slice(0, 80)
        : '',
    customMonoFont:
      typeof obj.customMonoFont === 'string'
        ? obj.customMonoFont.trim().slice(0, 80)
        : '',
    fontSizePx: fontSize,
    lineHeightScale: rawLineHeight,
    borderRadiusPx: radius,
    surfaceStyle: VALID_SURFACE_STYLES.has(obj.surfaceStyle as SurfaceStyle)
      ? (obj.surfaceStyle as SurfaceStyle)
      : DEFAULT_PERSONALIZATION_CONFIG.surfaceStyle,
    shadowLevel: VALID_SHADOW_LEVELS.has(obj.shadowLevel as ShadowLevel)
      ? (obj.shadowLevel as ShadowLevel)
      : DEFAULT_PERSONALIZATION_CONFIG.shadowLevel,
    borderContrast: VALID_BORDER_CONTRASTS.has(
      obj.borderContrast as BorderContrast
    )
      ? (obj.borderContrast as BorderContrast)
      : DEFAULT_PERSONALIZATION_CONFIG.borderContrast,
    reducedMotion: Boolean(obj.reducedMotion),
  }
}
