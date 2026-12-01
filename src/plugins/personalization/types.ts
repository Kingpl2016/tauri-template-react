import { z } from 'zod'

export const THEME_PACK_IDS = [
  'default',
  'vscode',
  'tokyo-night',
  'catppuccin',
  'nord',
  'rose-pine',
  'linear',
  'warm-paper',
  'github',
  'dracula',
  'solarized',
  'gruvbox',
  'one-dark',
] as const

export type ThemePackId = (typeof THEME_PACK_IDS)[number]

export type FontFamilyPreset = 'system' | 'inter' | 'humanist' | 'serif'
export type MonoFontPreset = 'system-mono' | 'jetbrains' | 'fira' | 'cascadia'
export type SurfaceStyle = 'solid' | 'glass' | 'bordered'
export type ShadowLevel = 'none' | 'subtle' | 'elevated'
export type BorderContrast = 'soft' | 'normal' | 'strong'
export type MotionSpeed = 'slow' | 'normal' | 'fast'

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
  /** Global letter-spacing in em (-0.02..0.05, default 0) */
  letterSpacingEm: number
  /** Enable ligatures in code/monospace elements */
  codeLigatures: boolean
  /** Component border radius in px (0..16, default 10) */
  borderRadiusPx: number
  /** Surface material treatment */
  surfaceStyle: SurfaceStyle
  /** Backdrop blur radius in px when surfaceStyle is 'glass' (0..32, default 12) */
  glassBlur: number
  /** Panel/surface opacity for glass & wallpaper modes (0.6..1, default 0.84) */
  surfaceOpacity: number
  /** Elevation / shadow strength */
  shadowLevel: ShadowLevel
  /** Border visibility / contrast level */
  borderContrast: BorderContrast
  /** Optional wallpaper (`preset:<id>` or `data:image/(png|jpeg|webp);base64,...`) */
  backgroundImage: string | null
  /** Wallpaper overlay dim strength (0..0.9, default 0.35) */
  backgroundDim: number
  /** Wallpaper blur radius in px (0..40, default 0) */
  backgroundBlur: number
  /** Native webview UI zoom factor (0.8..1.25, default 1) */
  uiScale: number
  /** Transition speed preset */
  motionSpeed: MotionSpeed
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

export interface WallpaperPresetDefinition {
  id: string
  name: string
  nameZh: string
  cssImage: string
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
  letterSpacingEm: 0,
  codeLigatures: true,
  borderRadiusPx: 10,
  surfaceStyle: 'solid',
  glassBlur: 12,
  surfaceOpacity: 0.84,
  shadowLevel: 'subtle',
  borderContrast: 'normal',
  backgroundImage: null,
  backgroundDim: 0.35,
  backgroundBlur: 0,
  uiScale: 1,
  motionSpeed: 'normal',
  reducedMotion: false,
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/
const SAFE_PRESET_BG_RE = /^preset:[a-z0-9-]+$/
const MAX_BG_DATA_URL_LENGTH = 2_200_000

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim())
}

export function isValidBackgroundSource(value: string): boolean {
  const trimmed = value.trim()
  if (SAFE_PRESET_BG_RE.test(trimmed)) return true
  if (trimmed.length > MAX_BG_DATA_URL_LENGTH) return false
  return SAFE_DATA_IMAGE_RE.test(trimmed)
}

function clampStep(
  value: number,
  min: number,
  max: number,
  step: number
): number {
  const clamped = Math.min(max, Math.max(min, value))
  return Math.round(clamped / step) * step
}

const PersonalizationSchema = z.object({
  version: z.literal(1).catch(1),
  themePack: z
    .enum(THEME_PACK_IDS)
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
    .transform(v => clampStep(v, 12, 18, 1))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.fontSizePx),
  lineHeightScale: z
    .number()
    .finite()
    .transform(v => Number(clampStep(v, 1.3, 1.8, 0.05).toFixed(2)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.lineHeightScale),
  letterSpacingEm: z
    .number()
    .finite()
    .transform(v => Number(clampStep(v, -0.02, 0.05, 0.005).toFixed(3)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.letterSpacingEm),
  codeLigatures: z
    .boolean()
    .catch(DEFAULT_PERSONALIZATION_CONFIG.codeLigatures),
  borderRadiusPx: z
    .number()
    .finite()
    .transform(v => clampStep(v, 0, 16, 1))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.borderRadiusPx),
  surfaceStyle: z
    .enum(['solid', 'glass', 'bordered'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.surfaceStyle),
  glassBlur: z
    .number()
    .finite()
    .transform(v => clampStep(v, 0, 32, 1))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.glassBlur),
  surfaceOpacity: z
    .number()
    .finite()
    .transform(v => Number(clampStep(v, 0.6, 1, 0.02).toFixed(2)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.surfaceOpacity),
  shadowLevel: z
    .enum(['none', 'subtle', 'elevated'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.shadowLevel),
  borderContrast: z
    .enum(['soft', 'normal', 'strong'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.borderContrast),
  backgroundImage: z
    .string()
    .transform(v => v.trim())
    .refine(isValidBackgroundSource)
    .nullable()
    .catch(null),
  backgroundDim: z
    .number()
    .finite()
    .transform(v => Number(clampStep(v, 0, 0.9, 0.05).toFixed(2)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.backgroundDim),
  backgroundBlur: z
    .number()
    .finite()
    .transform(v => clampStep(v, 0, 40, 1))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.backgroundBlur),
  uiScale: z
    .number()
    .finite()
    .transform(v => Number(clampStep(v, 0.8, 1.25, 0.05).toFixed(2)))
    .catch(DEFAULT_PERSONALIZATION_CONFIG.uiScale),
  motionSpeed: z
    .enum(['slow', 'normal', 'fast'])
    .catch(DEFAULT_PERSONALIZATION_CONFIG.motionSpeed),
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
