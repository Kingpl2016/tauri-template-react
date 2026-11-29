import { cn } from '@/shared/lib/utils'
import { useUIStore } from '@/core/store/ui-store'
import { PluginPageHost } from './PluginPageHost'
import { WorkspaceStarter } from './WorkspaceStarter'

interface MainWindowContentProps {
  children?: React.ReactNode
  className?: string
}

export function MainWindowContent({
  children,
  className,
}: MainWindowContentProps) {
  const canvasStyle = useUIStore(state => state.canvasStyle)
  const focusMode = useUIStore(state => state.focusMode)
  const isFloating = canvasStyle === 'floating' && !focusMode

  return (
    <div
      className={cn(
        'flex h-full flex-col bg-shell',
        isFloating && 'p-1.5 pt-1',
        className
      )}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas',
          isFloating && 'rounded-xl border border-border/70 shadow-xs'
        )}
      >
        {children ?? (
          <PluginPageHost
            target="main-content"
            slotFallback={<WorkspaceStarter />}
          />
        )}
      </div>
    </div>
  )
}
