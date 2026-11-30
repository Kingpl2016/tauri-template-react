import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

interface SettingsFieldProps {
  label: string
  children: ReactNode
  description?: string
}

interface SettingsRowProps {
  label: string
  description?: string
  children: ReactNode
}

interface SettingsSectionProps {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}

export function SettingsRow({
  label,
  description,
  children,
}: SettingsRowProps) {
  return (
    <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 space-y-0.5">
        <Label className="text-xs font-medium text-foreground">{label}</Label>
        {description && (
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function SettingsField({
  label,
  children,
  description,
}: SettingsFieldProps) {
  return (
    <div className="space-y-2 p-3.5">
      <Label className="text-xs font-medium text-foreground">{label}</Label>
      {children}
      {description && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}

export function SettingsSection({
  title,
  description,
  action,
  children,
}: SettingsSectionProps) {
  return (
    <section className="space-y-2">
      <div className="flex items-end justify-between gap-2 px-1">
        <div className="space-y-0.5">
          <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {title}
          </h3>
          {description && (
            <p className="text-[11px] text-muted-foreground/80">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
        {children}
      </div>
    </section>
  )
}
