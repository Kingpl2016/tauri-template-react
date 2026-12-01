import { cn } from '@/shared/lib/utils'

/**
 * High-DPI Orbit Flux application brand emblem used across Welcome Launchpad
 * and About dialogs.
 */
export function AppBrandIcon({ className }: { className?: string }) {
  return (
    <img
      src="/Icon.svg"
      alt=""
      draggable={false}
      className={cn('shrink-0 select-none', className)}
    />
  )
}
