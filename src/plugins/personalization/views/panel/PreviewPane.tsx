import { Sparkles } from 'lucide-react'
import { resolveBackgroundCss } from '../../apply-theme'
import type { PersonalizationConfig } from '../../types'

export function PreviewPane({
  t,
  config,
  themePackName,
}: {
  t: (key: string) => string
  config: PersonalizationConfig
  themePackName: string
}) {
  const wallpaperCss = resolveBackgroundCss(config.backgroundImage)

  return (
    <aside
      data-testid="personalization-live-preview"
      className="hidden w-70 shrink-0 flex-col justify-between border-s border-border/60 bg-shell/45 p-4 @[760px]:flex"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-brand" />
            <span>{t('previewTitle')}</span>
          </span>
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-medium text-brand">
            {themePackName}
          </span>
        </div>

        {/* Mini Workbench Mock */}
        <div className="relative overflow-hidden rounded-xl border border-border/80 bg-background p-2.5 shadow-sm">
          {wallpaperCss && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: wallpaperCss,
                  filter: `blur(${Math.min(16, config.backgroundBlur)}px)`,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: `color-mix(in oklch, var(--background) ${Math.round(config.backgroundDim * 100)}%, transparent)`,
                }}
              />
            </>
          )}

          <div className="relative overflow-hidden rounded-lg border border-border/70 bg-canvas/90 shadow-xs backdrop-blur-xs">
            <div className="flex h-6 items-center justify-between border-b border-border/60 bg-shell/85 px-2">
              <div className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-400/80" />
                <span className="h-2 w-2 rounded-full bg-amber-400/80" />
                <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
              </div>
              <span className="font-mono text-[9px] text-muted-foreground">
                {config.borderRadiusPx}px · {Math.round(config.uiScale * 100)}%
              </span>
            </div>

            <div className="flex min-h-32">
              <div className="flex w-12 shrink-0 flex-col gap-1 border-e border-border/60 bg-shell/65 p-1.5">
                <span className="h-4 rounded bg-brand-soft" />
                <span className="h-3.5 rounded bg-muted/80" />
                <span className="h-3.5 rounded bg-muted/50" />
              </div>

              <div className="flex-1 space-y-2 p-2.5">
                <div className="rounded-lg border border-border/70 bg-card p-2.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {t('previewHeading')}
                    </span>
                    <span className="shrink-0 rounded-md bg-brand px-2 py-0.5 text-[10px] font-medium text-brand-foreground">
                      {t('previewAction')}
                    </span>
                  </div>
                  <p
                    className="mt-1.5 text-[11px] text-muted-foreground"
                    style={{
                      lineHeight: config.lineHeightScale,
                      letterSpacing: `${config.letterSpacingEm}em`,
                    }}
                  >
                    {t('previewBody')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Typography & Ligature Specimen */}
        <div className="space-y-2 rounded-xl border border-border/70 bg-card/65 p-3">
          <div className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {t('sampleTitle')}
          </div>
          <p
            className="text-xs text-foreground"
            style={{
              lineHeight: config.lineHeightScale,
              letterSpacing: `${config.letterSpacingEm}em`,
            }}
          >
            {t('sampleBody')}
          </p>
          <pre
            className="overflow-x-auto rounded-lg bg-muted/70 px-2.5 py-1.5 font-mono text-[11px] text-brand"
            style={{
              fontVariantLigatures: config.codeLigatures ? 'normal' : 'none',
            }}
          >
            <code>{`const ok = a => a !== b && a >= ${config.fontSizePx}`}</code>
          </pre>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-3 text-[10px] text-muted-foreground">
        <span className="rounded-md bg-muted/70 px-1.5 py-0.5 font-mono">
          {config.fontSizePx}px
        </span>
        <span className="rounded-md bg-muted/70 px-1.5 py-0.5 font-mono">
          LH {config.lineHeightScale.toFixed(2)}
        </span>
        <span className="rounded-md bg-muted/70 px-1.5 py-0.5 capitalize">
          {config.surfaceStyle}
        </span>
        <span className="rounded-md bg-muted/70 px-1.5 py-0.5 capitalize">
          {config.motionSpeed}
        </span>
      </div>
    </aside>
  )
}
