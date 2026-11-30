import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
}

interface SegmentedRadioGroupProps<T extends string> {
  ariaLabel: string
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (next: T) => void
  disabled?: boolean
  /** Optional grid layout classes (defaults to inline-flex pill bar) */
  variant?: 'inline' | 'grid'
  columnsClassName?: string
  className?: string
  itemClassName?: string
}

/**
 * Shared accessible `role="radiogroup"` segmented control used across
 * preferences panes, workspace layout popovers, and personalization controls.
 */
export function SegmentedRadioGroup<T extends string>({
  ariaLabel,
  value,
  options,
  onChange,
  disabled = false,
  variant = 'inline',
  columnsClassName,
  className,
  itemClassName,
}: SegmentedRadioGroupProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        variant === 'grid'
          ? cn(
              'grid gap-1 rounded-lg border border-border/70 bg-muted/50 p-0.5',
              columnsClassName
            )
          : 'inline-flex rounded-lg border border-border/70 bg-muted/50 p-0.5',
        className
      )}
    >
      {options.map(opt => {
        const Icon = opt.icon
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all',
              active
                ? 'bg-canvas font-medium text-brand shadow-2xs'
                : 'text-muted-foreground hover:text-foreground',
              itemClassName
            )}
          >
            {Icon && <Icon className="h-3 w-3 shrink-0" />}
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}
