import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export interface SidebarNavItem<T extends string = string> {
  id: T
  label: string
  icon?: LucideIcon
  badge?: string | number
}

export function SidebarNav<T extends string>({
  ariaLabel,
  header,
  items,
  value,
  onChange,
  footer,
  className,
}: {
  ariaLabel: string
  header?: ReactNode
  items: readonly SidebarNavItem<T>[]
  value: T
  onChange: (next: T) => void
  footer?: ReactNode
  className?: string
}) {
  return (
    <aside
      className={cn(
        'flex w-46 shrink-0 flex-col justify-between border-e border-border/60 bg-shell/60 p-2.5 select-none',
        className
      )}
    >
      <div className="space-y-2.5">
        {header}
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label={ariaLabel}
          className="space-y-0.5"
        >
          {items.map(item => {
            const Icon = item.icon
            const active = item.id === value
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(item.id)}
                className={cn(
                  'relative flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-xs transition-colors',
                  active
                    ? 'bg-brand-soft font-medium text-brand'
                    : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-brand"
                  />
                )}
                <span className="flex min-w-0 items-center gap-2">
                  {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                      active
                        ? 'bg-brand/15 text-brand'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {footer && <div className="border-t border-border/60 pt-2">{footer}</div>}
    </aside>
  )
}
