import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'

export function TitlebarSlotButton({
  icon: Icon,
  label,
  active = false,
  onClick,
  testId,
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  onClick: () => void
  testId?: string
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-no-drag="true"
      data-testid={testId}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-7 w-7 rounded-md text-foreground/75 hover:text-foreground',
        active && 'bg-brand-soft text-brand hover:text-brand'
      )}
    >
      <Icon className="h-3.5 w-3.5" />
    </Button>
  )
}

export function WindowSlotTrigger({
  icon,
  label,
  isOpen,
  subscribe,
  onToggle,
  testId,
}: {
  icon: LucideIcon
  label: string
  isOpen: () => boolean
  subscribe?: (listener: () => void) => () => void
  onToggle: () => void
  testId?: string
}) {
  const [open, setOpen] = useState(() => isOpen())

  useEffect(() => {
    return subscribe?.(() => {
      setOpen(isOpen())
    })
  }, [isOpen, subscribe])

  return (
    <TitlebarSlotButton
      icon={icon}
      label={label}
      active={open}
      onClick={onToggle}
      testId={testId}
    />
  )
}
