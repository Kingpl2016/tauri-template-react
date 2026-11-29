import type { ReactNode } from 'react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logger } from '@/core/tauri/logger'
import { MAX_PLUGIN_CRASHES, usePluginStore } from './plugin-store'

interface PluginBoundaryProps {
  pluginId: string
  children: ReactNode
}

function PluginErrorFallback({
  pluginId,
  error,
  resetErrorBoundary,
}: FallbackProps & { pluginId: string }) {
  const crashCount = usePluginStore(
    state => state.records[pluginId]?.crashCount ?? 0
  )
  const tripped = crashCount >= MAX_PLUGIN_CRASHES
  const message = error instanceof Error ? error.message : String(error)

  return (
    <div className="flex flex-col gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs">
      <div className="flex items-center gap-1.5 font-medium text-destructive">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Plugin error: {pluginId}</span>
      </div>
      {message && (
        <p className="line-clamp-2 text-muted-foreground">{message}</p>
      )}
      {!tripped && (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={resetErrorBoundary}
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            Retry
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * Isolates rendering failures inside an individual plugin contribution
 * so a single buggy plugin cannot crash the host shell.
 */
export function PluginBoundary({ pluginId, children }: PluginBoundaryProps) {
  return (
    <ErrorBoundary
      FallbackComponent={props => (
        <PluginErrorFallback {...props} pluginId={pluginId} />
      )}
      onError={(error, info) => {
        const message = error instanceof Error ? error.message : String(error)
        logger.error(`Plugin "${pluginId}" UI threw an error`, {
          error: message,
          componentStack: info.componentStack,
        })
        usePluginStore.getState().recordPluginCrash(pluginId, message)
      }}
    >
      {children}
    </ErrorBoundary>
  )
}
