import type {
  FontFamilyPreset,
  MonoFontPreset,
  ThemePackDefinition,
  ThemePackId,
} from './types'

const DEFAULT_THEME_PACK: ThemePackDefinition = {
  id: 'default',
  name: 'Studio Default',
  nameZh: 'Studio 默认',
  previewSwatches: ['#6366f1', '#14161f', '#1c1f2b'],
  light: {},
  dark: {},
}

export const THEME_PACKS: readonly ThemePackDefinition[] = [
  DEFAULT_THEME_PACK,
  {
    id: 'vscode',
    name: 'VS Code Modern',
    nameZh: 'VS Code 现代',
    previewSwatches: ['#0078d4', '#181818', '#1f1f1f'],
    light: {
      shell: '#f3f3f3',
      canvas: '#ffffff',
      background: '#ffffff',
      card: '#ffffff',
      popover: '#ffffff',
      border: '#e5e5e5',
      brand: '#0066b8',
    },
    dark: {
      shell: '#181818',
      canvas: '#1f1f1f',
      background: '#1f1f1f',
      card: '#252526',
      popover: '#252526',
      muted: '#2a2d2e',
      accent: '#2a2d2e',
      border: 'rgba(255, 255, 255, 0.1)',
      brand: '#3794ff',
    },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    nameZh: '东京夜景',
    previewSwatches: ['#7aa2f7', '#16161e', '#1a1b26'],
    light: {
      shell: '#d5d6db',
      canvas: '#e1e2e7',
      background: '#e1e2e7',
      card: '#ebeef5',
      popover: '#ebeef5',
      foreground: '#343b58',
      mutedForeground: '#6172b0',
      border: 'rgba(52, 59, 88, 0.14)',
      brand: '#34548a',
    },
    dark: {
      shell: '#16161e',
      canvas: '#1a1b26',
      background: '#1a1b26',
      card: '#24283b',
      popover: '#24283b',
      foreground: '#c0caf5',
      muted: '#292e42',
      mutedForeground: '#787c99',
      accent: '#292e42',
      border: 'rgba(122, 162, 247, 0.16)',
      brand: '#7aa2f7',
    },
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    nameZh: '卡布奇诺',
    previewSwatches: ['#cba6f7', '#181825', '#1e1e2e'],
    light: {
      shell: '#e6e9ef',
      canvas: '#eff1f5',
      background: '#eff1f5',
      card: '#ffffff',
      popover: '#ffffff',
      foreground: '#4c4f69',
      mutedForeground: '#6c6f85',
      border: 'rgba(76, 79, 105, 0.14)',
      brand: '#8839ef',
    },
    dark: {
      shell: '#181825',
      canvas: '#1e1e2e',
      background: '#1e1e2e',
      card: '#28283d',
      popover: '#28283d',
      foreground: '#cdd6f4',
      muted: '#313244',
      mutedForeground: '#9399b2',
      accent: '#313244',
      border: 'rgba(203, 166, 247, 0.16)',
      brand: '#cba6f7',
    },
  },
  {
    id: 'nord',
    name: 'Nord Arctic',
    nameZh: 'Nord 极地',
    previewSwatches: ['#88c0d0', '#242933', '#2e3440'],
    light: {
      shell: '#e5e9f0',
      canvas: '#eceff4',
      background: '#eceff4',
      card: '#f8fafc',
      popover: '#f8fafc',
      foreground: '#2e3440',
      mutedForeground: '#4c566a',
      border: 'rgba(46, 52, 64, 0.14)',
      brand: '#5e81ac',
    },
    dark: {
      shell: '#242933',
      canvas: '#2e3440',
      background: '#2e3440',
      card: '#3b4252',
      popover: '#3b4252',
      foreground: '#eceff4',
      muted: '#434c5e',
      mutedForeground: '#a5b1c2',
      accent: '#434c5e',
      border: 'rgba(136, 192, 208, 0.18)',
      brand: '#88c0d0',
    },
  },
  {
    id: 'rose-pine',
    name: 'Rosé Pine',
    nameZh: '玫瑰松木',
    previewSwatches: ['#ebbcba', '#191724', '#1f1d2e'],
    light: {
      shell: '#f2e9e1',
      canvas: '#faf4ed',
      background: '#faf4ed',
      card: '#fffaf3',
      popover: '#fffaf3',
      foreground: '#575279',
      mutedForeground: '#797593',
      border: 'rgba(87, 82, 121, 0.14)',
      brand: '#b4637a',
    },
    dark: {
      shell: '#191724',
      canvas: '#1f1d2e',
      background: '#1f1d2e',
      card: '#26233a',
      popover: '#26233a',
      foreground: '#e0def4',
      muted: '#2a273f',
      mutedForeground: '#908caa',
      accent: '#2a273f',
      border: 'rgba(235, 188, 186, 0.16)',
      brand: '#ebbcba',
    },
  },
  {
    id: 'linear',
    name: 'Linear Mono',
    nameZh: 'Linear 石墨',
    previewSwatches: ['#5e6ad2', '#0e0f12', '#14151a'],
    light: {
      shell: '#f4f5f8',
      canvas: '#ffffff',
      background: '#ffffff',
      card: '#ffffff',
      popover: '#ffffff',
      border: 'rgba(15, 23, 42, 0.09)',
      brand: '#5e6ad2',
    },
    dark: {
      shell: '#0e0f12',
      canvas: '#14151a',
      background: '#14151a',
      card: '#1b1d24',
      popover: '#1b1d24',
      foreground: '#f2f3f5',
      muted: '#22242d',
      mutedForeground: '#8a8f98',
      accent: '#242630',
      border: 'rgba(255, 255, 255, 0.08)',
      brand: '#707be0',
    },
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    nameZh: '暖纸阅读',
    previewSwatches: ['#c26d3a', '#efeae1', '#f7f4ed'],
    light: {
      shell: '#efeae1',
      canvas: '#f7f4ed',
      background: '#f7f4ed',
      card: '#fdfbf7',
      popover: '#fdfbf7',
      foreground: '#2b241d',
      muted: '#eae4d8',
      mutedForeground: '#75685a',
      accent: '#e8e0d2',
      border: 'rgba(60, 48, 36, 0.13)',
      brand: '#c26d3a',
    },
    dark: {
      shell: '#1c1917',
      canvas: '#24201d',
      background: '#24201d',
      card: '#2d2824',
      popover: '#2d2824',
      foreground: '#f5efe6',
      muted: '#332d28',
      mutedForeground: '#a89f93',
      accent: '#38312b',
      border: 'rgba(245, 239, 230, 0.1)',
      brand: '#e08b57',
    },
  },
] as const

export function getThemePack(id: ThemePackId): ThemePackDefinition {
  return THEME_PACKS.find(pack => pack.id === id) ?? DEFAULT_THEME_PACK
}

export const QUICK_ACCENT_SWATCHES = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#f43f5e',
  '#ec4899',
  '#64748b',
] as const

export const UI_FONT_STACKS: Record<
  FontFamilyPreset,
  { label: string; stack: string }
> = {
  system: {
    label: 'System UI',
    stack:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
  inter: {
    label: 'Inter / Geometric',
    stack:
      "'Inter', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
  humanist: {
    label: 'Humanist Sans',
    stack:
      "'Segoe UI Variable', 'Noto Sans SC', 'Source Han Sans SC', 'Trebuchet MS', sans-serif",
  },
  serif: {
    label: 'Editorial Serif',
    stack: "Georgia, 'Noto Serif SC', 'Songti SC', 'SimSun', serif",
  },
}

export const MONO_FONT_STACKS: Record<
  MonoFontPreset,
  { label: string; stack: string }
> = {
  'system-mono': {
    label: 'System Mono',
    stack: "ui-monospace, SFMono-Regular, 'Cascadia Code', Consolas, monospace",
  },
  jetbrains: {
    label: 'JetBrains Mono',
    stack:
      "'JetBrains Mono', 'Cascadia Code', Consolas, ui-monospace, monospace",
  },
  fira: {
    label: 'Fira Code',
    stack: "'Fira Code', 'Cascadia Code', Consolas, ui-monospace, monospace",
  },
  cascadia: {
    label: 'Cascadia Code',
    stack:
      "'Cascadia Code', 'Cascadia Mono', Consolas, ui-monospace, monospace",
  },
}
