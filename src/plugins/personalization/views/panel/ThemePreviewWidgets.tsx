import { Sparkles } from 'lucide-react'
import type { ThemePackDefinition } from '../../types'

export function ThemeSkeletonPreview({
  pack,
  isDarkPreview,
}: {
  pack: ThemePackDefinition
  isDarkPreview: boolean
}) {
  const tokens = isDarkPreview ? pack.dark : pack.light
  const shellBg =
    tokens.shell ??
    pack.previewSwatches[1] ??
    (isDarkPreview ? '#18181b' : '#f4f4f5')
  const canvasBg =
    tokens.canvas ??
    pack.previewSwatches[2] ??
    (isDarkPreview ? '#1f2026' : '#ffffff')
  const cardBg = tokens.card ?? (isDarkPreview ? '#27272f' : '#f8fafc')
  const brandColor = tokens.brand ?? pack.previewSwatches[0] ?? '#6366f1'
  const lineBg =
    tokens.border ??
    (isDarkPreview ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)')

  return (
    <div
      className="flex h-11 w-full overflow-hidden rounded-md border border-foreground/10"
      style={{ backgroundColor: canvasBg }}
    >
      <div
        className="flex w-4 shrink-0 flex-col items-center gap-1 border-r py-1.5"
        style={{ backgroundColor: shellBg, borderColor: lineBg }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: brandColor }}
        />
        <span
          className="h-1 w-2 rounded-full opacity-50"
          style={{ backgroundColor: lineBg }}
        />
      </div>
      <div className="flex flex-1 flex-col justify-between p-1.5">
        <div className="flex items-center justify-between gap-1">
          <span
            className="h-1.5 w-7 rounded-full"
            style={{ backgroundColor: brandColor }}
          />
          <span
            className="h-1.5 w-3 rounded-full"
            style={{ backgroundColor: lineBg }}
          />
        </div>
        <div
          className="h-4 w-full rounded-[3px] border"
          style={{ backgroundColor: cardBg, borderColor: lineBg }}
        />
      </div>
    </div>
  )
}

export function LivePreviewCard({
  t,
  themePackName,
}: {
  t: (key: string) => string
  themePackName: string
}) {
  return (
    <div
      data-testid="personalization-live-preview"
      className="overflow-hidden rounded-xl border border-border/80 bg-shell/70 p-2 shadow-xs"
    >
      <div className="flex items-center justify-between px-1 pb-1.5 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1 font-medium">
          <Sparkles className="h-3 w-3 text-brand" />
          <span>{t('previewTitle')}</span>
        </span>
        <span className="rounded-full bg-brand-soft px-1.5 py-0.5 font-medium text-brand">
          {themePackName}
        </span>
      </div>
      <div className="rounded-lg border border-border/70 bg-card p-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-foreground">
            {t('previewHeading')}
          </span>
          <span className="shrink-0 rounded-md bg-brand px-2 py-0.5 text-[10px] font-medium text-brand-foreground">
            {t('previewAction')}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
          {t('previewBody')}
        </p>
      </div>
    </div>
  )
}
