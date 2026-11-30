import { z } from 'zod'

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

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim())
}

const PersonalizationSchema = z.object({
  version: z.literal(1).catch(1),
  themePack: z
    .enum([
      'default',
      'vscode',
      'tokyo-night',
      'catppuccin',
      'nord',
      'rose-pine',
      'linear',
      'warm-paper',
    ])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.themePack),
  customAccentHex: z
    .string()
    .transform(v => v.trim())
    .refine(isValidHexColor)
    .nullable()
    .catch(null),
  uiFont: z
    .enum(['system', 'inter', 'humanist', 'serif'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.uiFont),
  monoFont: z
    .enum(['system-mono', 'jetbrains', 'fira', 'cascadia'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.monoFont),
  customUiFont: z
    .string()
    .transform(v => v.trim().slice(0, 80))
    .catch(''),
  customMonoFont: z
    .string()
    .transform(v => v.trim().slice(0, 80))
    .catch(''),
  fontSizePx: z
    .number()
    .finite()
    .transform(v => Math.min(18, Math.max(12, Math.round(v))))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.fontSizePx),
  lineHeightScale: z
    .number()
    .finite()
    .transform(v => Math.min(1.8, Math.max(1.3, Math.round(v * 20) / 20)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.lineHeightScale),
  borderRadiusPx: z
    .number()
    .finite()
    .transform(v => Math.min(16, Math.max(0, Math.round(v))))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.borderRadiusPx),
  surfaceStyle: z
    .enum(['solid', 'glass', 'bordered'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.surfaceStyle),
  shadowLevel: z
    .enum(['none', 'subtle', 'elevated'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.shadowLevel),
  borderContrast: z
    .enum(['soft', 'normal', 'strong'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.borderContrast),
  reducedMotion: z.boolean().catch(false),
})

export function normalizePersonalizationConfig(
  raw: unknown
): PersonalizationConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PERSONALIZATION_CONFIG }
  }
  return PersonalizationSchema.parse(raw)
}
