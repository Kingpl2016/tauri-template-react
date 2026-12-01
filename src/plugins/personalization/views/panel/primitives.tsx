import type { ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import {
  SegmentedRadioGroup,
  type SegmentedOption,
} from '@/shared/components/SegmentedRadioGroup'
import { cn } from '@/shared/lib/utils'

export function SettingsSection({
  title,
  description,
  action,
  bare = false,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  bare?: boolean
  children: ReactNode
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-end justify-between gap-3 px-0.5">
        <div className="space-y-0.5">
          <h3 className="text-[13px] font-semibold tracking-tight text-foreground">
            {title}
          </h3>
          {description && (
            <p className="text-[11px] text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {bare ? (
        children
      ) : (
        <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card/65 shadow-2xs">
          {children}
        </div>
      )}
    </section>
  )
}

export function SettingRow({
  label,
  description,
  vertical = false,
  children,
}: {
  label: string
  description?: string
  vertical?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'px-3.5 py-3',
        vertical ? 'space-y-2' : 'flex items-center justify-between gap-4'
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="text-xs font-medium text-foreground">{label}</div>
        {description && (
          <div className="text-[11px] leading-snug text-muted-foreground">
            {description}
          </div>
        )}
      </div>
      <div className={cn(!vertical && 'shrink-0')}>{children}</div>
    </div>
  )
}

export function SegmentedSettingRow<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
}: {
  label: string
  description?: string
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (next: T) => void
}) {
  const colsClass =
    options.length === 2
      ? 'grid-cols-2 bg-muted/45'
      : options.length === 4
        ? 'grid-cols-4 bg-muted/45'
        : 'grid-cols-3 bg-muted/45'

  return (
    <SettingRow label={label} description={description} vertical>
      <SegmentedRadioGroup
        ariaLabel={label}
        variant="grid"
        columnsClassName={colsClass}
        itemClassName="py-1.5 text-xs"
        value={value}
        options={options}
        onChange={onChange}
      />
    </SettingRow>
  )
}

export function SliderSettingRow({
  label,
  description,
  displayValue,
  value,
  defaultValue,
  min,
  max,
  step,
  resetLabel,
  extraControls,
  onChange,
  onReset,
}: {
  label: string
  description?: string
  displayValue: string
  value: number
  defaultValue?: number
  min: number
  max: number
  step: number
  resetLabel?: string
  extraControls?: ReactNode
  onChange: (next: number) => void
  onReset?: () => void
}) {
  const showReset =
    onReset !== undefined &&
    defaultValue !== undefined &&
    Math.abs(value - defaultValue) > 0.0005

  return (
    <div className="space-y-2 px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-foreground">{label}</div>
          {description && (
            <div className="text-[11px] text-muted-foreground">
              {description}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {extraControls}
          {showReset && (
            <button
              type="button"
              onClick={onReset}
              title={resetLabel}
              aria-label={`${resetLabel ?? 'Reset'} ${label}`}
              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <span className="min-w-11 rounded-md bg-muted/70 px-1.5 py-0.5 text-center font-mono text-[11px] font-medium text-foreground tabular-nums">
            {displayValue}
          </span>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        className="h-1.5 w-full cursor-pointer accent-brand"
      />
    </div>
  )
}
