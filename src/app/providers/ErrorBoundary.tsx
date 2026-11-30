import type { ErrorInfo, ReactNode } from 'react'
import {
  ErrorBoundary as ReactErrorBoundary,
  type FallbackProps,
} from 'react-error-boundary'
import { saveCrashState } from '@/core/tauri/recovery'
import { logger } from '@/core/tauri/logger'

interface Props {
  children: ReactNode
}

function saveCrashData(error: Error, errorInfo: ErrorInfo): void {
  const appState = {
    url: window.location.href,
    userAgent: navigator.userAgent,
    timestamp: new Date().toISOString(),
  }

  void saveCrashState(appState, {
    error: error.message,
    stack: error.stack || 'No stack trace available',
    componentStack: errorInfo.componentStack || undefined,
  }).catch(saveError => {
    logger.error('Failed to save crash data', { saveError })
  })
}

function AppErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const err = error instanceof Error ? error : new Error(String(error))

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-8">
      <div className="w-full max-w-md text-center">
        <div className="mb-6">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <svg
              className="h-8 w-8 text-destructive"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mb-6 text-muted-foreground">
            The application encountered an unexpected error. Your data has been
            saved automatically.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full rounded-md bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Reload Application
          </button>

          <button
            type="button"
            onClick={resetErrorBoundary}
            className="w-full rounded-md bg-secondary px-4 py-2 text-secondary-foreground transition-colors hover:bg-secondary/90"
          >
            Try Again
          </button>
        </div>

        {import.meta.env.DEV && (
          <details className="mt-6 text-left">
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
              Error Details (Development Only)
            </summary>
            <div className="mt-2 rounded-md bg-muted p-3 font-mono text-xs">
              <div className="mb-1 font-semibold text-destructive">
                {err.name}: {err.message}
              </div>
              {err.stack && (
                <pre className="overflow-auto whitespace-pre-wrap text-muted-foreground">
                  {err.stack}
                </pre>
              )}
            </div>
          </details>
        )}
      </div>
    </div>
  )
}

/**
 * Top-level error boundary that logs crashes, persists recovery state,
 * and shows a recovery fallback UI via react-error-boundary.
 */
export function ErrorBoundary({ children }: Props) {
  return (
    <ReactErrorBoundary
      FallbackComponent={AppErrorFallback}
      onError={(error, info) => {
        const err = error instanceof Error ? error : new Error(String(error))
        logger.error('Application crashed', {
          error: err.message,
          stack: err.stack,
        })
        saveCrashData(err, info)
      }}
    >
      {children}
    </ReactErrorBoundary>
  )
}
