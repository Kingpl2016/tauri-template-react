import { Check } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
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
      className="flex h-14 w-full overflow-hidden rounded-lg border border-foreground/10"
      style={{ backgroundColor: canvasBg }}
    >
      <div
        className="flex w-5 shrink-0 flex-col items-center gap-1.5 border-e py-2"
        style={{ backgroundColor: shellBg, borderColor: lineBg }}
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: brandColor }}
        />
        <span
          className="h-1 w-2.5 rounded-full opacity-55"
          style={{ backgroundColor: lineBg }}
        />
        <span
          className="h-1 w-2 rounded-full opacity-40"
          style={{ backgroundColor: lineBg }}
        />
      </div>
      <div className="flex flex-1 flex-col justify-between p-2">
        <div className="flex items-center justify-between gap-1">
          <span
            className="h-1.5 w-9 rounded-full"
            style={{ backgroundColor: brandColor }}
          />
          <span
            className="h-2.5 w-6 rounded-sm"
            style={{ backgroundColor: brandColor, opacity: 0.85 }}
          />
        </div>
        <div
          className="flex h-6 w-full items-center gap-1.5 rounded border px-1.5"
          style={{ backgroundColor: cardBg, borderColor: lineBg }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: brandColor }}
          />
          <span
            className="h-1 w-10 rounded-full opacity-60"
            style={{ backgroundColor: lineBg }}
          />
        </div>
      </div>
    </div>
  )
}

export function ColorModeCard({
  mode,
  label,
  active,
  onSelect,
}: {
  mode: 'light' | 'dark' | 'system'
  label: string
  active: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        'group relative flex flex-col gap-2 rounded-xl border p-2 text-start transition-all',
        active
          ? 'border-brand bg-brand-soft/45 ring-2 ring-brand/25'
          : 'border-border/70 bg-card/60 hover:border-border hover:bg-accent/40'
      )}
    >
      <div className="relative flex h-12 w-full overflow-hidden rounded-lg border border-foreground/10">
        {mode === 'system' ? (
          <>
            <div className="flex w-1/2 flex-col justify-between bg-zinc-50 p-1.5">
              <span className="h-1.5 w-5 rounded-full bg-indigo-500" />
              <span className="h-4 w-full rounded bg-white shadow-2xs ring-1 ring-black/8" />
            </div>
            <div className="flex w-1/2 flex-col justify-between bg-zinc-900 p-1.5">
              <span className="h-1.5 w-5 rounded-full bg-indigo-400" />
              <span className="h-4 w-full rounded bg-zinc-800 ring-1 ring-white/10" />
            </div>
          </>
        ) : (
          <div
            className={cn(
              'flex flex-1 flex-col justify-between p-1.5',
              mode === 'dark' ? 'bg-zinc-900' : 'bg-zinc-50'
            )}
          >
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  'h-1.5 w-7 rounded-full',
                  mode === 'dark' ? 'bg-indigo-400' : 'bg-indigo-500'
                )}
              />
              <span
                className={cn(
                  'h-1.5 w-3 rounded-full',
                  mode === 'dark' ? 'bg-zinc-700' : 'bg-zinc-300'
                )}
              />
            </div>
            <div
              className={cn(
                'h-4 w-full rounded',
                mode === 'dark'
                  ? 'bg-zinc-800 ring-1 ring-white/10'
                  : 'bg-white shadow-2xs ring-1 ring-black/8'
              )}
            />
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-0.5">
        <span className="text-xs font-medium text-foreground">{label}</span>
        {active && (
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <Check className="h-2.5 w-2.5" />
          </span>
        )}
      </div>
    </button>
  )
}
