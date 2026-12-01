import type { ReactNode } from 'react'
import { Maximize2, Minimize2, Puzzle, X, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PluginWindowSize } from '@/core/plugin-api'
import type { FloatingWindowRect } from '@/core/store/ui-store'
import { cn } from '@/shared/lib/utils'
import { type ResizeEdge, useWindowGesture } from './use-window-gesture'

const RESIZE_HANDLES: readonly { edge: ResizeEdge; className: string }[] = [
  { edge: 'n', className: 'inset-x-2 -top-1 h-2 cursor-ns-resize' },
  { edge: 's', className: 'inset-x-2 -bottom-1 h-2 cursor-ns-resize' },
  { edge: 'e', className: 'inset-y-2 -right-1 w-2 cursor-ew-resize' },
  { edge: 'w', className: 'inset-y-2 -left-1 w-2 cursor-ew-resize' },
  { edge: 'ne', className: '-top-1 -right-1 h-3 w-3 cursor-nesw-resize' },
  { edge: 'nw', className: '-top-1 -left-1 h-3 w-3 cursor-nwse-resize' },
  { edge: 'se', className: '-right-1 -bottom-1 h-3 w-3 cursor-nwse-resize' },
  { edge: 'sw', className: '-bottom-1 -left-1 h-3 w-3 cursor-nesw-resize' },
]

const HEADER_BUTTON_CLASS =
  'flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground'

export interface FloatingWindowFrameProps {
  windowKey: string
  title: string
  icon?: LucideIcon
  rect: FloatingWindowRect
  zIndex: number
  maximized: boolean
  active: boolean
  minSize: PluginWindowSize
  extraActions?: ReactNode
  children: ReactNode
  onFocus: () => void
  onClose: () => void
  onToggleMaximize: () => void
  onCommitRect: (rect: FloatingWindowRect) => void
}

/**
 * Non-modal floating window chrome: drag via header, 8-way resize, maximize,
 * click-to-front. No backdrop and no focus trap so the workbench stays usable.
 */
export function FloatingWindowFrame({
  windowKey,
  title,
  icon: Icon = Puzzle,
  rect,
  zIndex,
  maximized,
  active,
  minSize,
  extraActions,
  children,
  onFocus,
  onClose,
  onToggleMaximize,
  onCommitRect,
}: FloatingWindowFrameProps) {
  const { t } = useTranslation()
  const { frameRef, gestureProps } = useWindowGesture({
    rect,
    minSize,
    disabled: maximized,
    onCommit: onCommitRect,
  })
  const titleId = `floating-window-title-${windowKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`

  return (
    <div
      ref={frameRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-floating-window={windowKey}
      data-active={active || undefined}
      onPointerDownCapture={onFocus}
      onKeyDown={event => {
        if (event.key === 'Escape' && active) {
          event.stopPropagation()
          onClose()
        }
      }}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        zIndex,
      }}
      className={cn(
        'fixed flex animate-in flex-col overflow-hidden rounded-xl border bg-canvas text-foreground shadow-2xl duration-150 fade-in zoom-in-95',
        active ? 'border-border ring-1 ring-brand/25' : 'border-border/70'
      )}
    >
      <div
        {...gestureProps('move')}
        onDoubleClick={event => {
          if ((event.target as HTMLElement).closest('button')) return
          onToggleMaximize()
        }}
        className={cn(
          'flex h-9 shrink-0 touch-none items-center justify-between gap-2 border-b border-border/60 bg-shell/70 ps-3 pe-1.5 select-none',
          !maximized && 'cursor-grab active:cursor-grabbing'
        )}
      >
        <div
          id={titleId}
          className="flex min-w-0 items-center gap-2 text-xs font-semibold"
        >
          <Icon className="h-3.5 w-3.5 shrink-0 text-brand" />
          <span className="truncate">{title}</span>
        </div>
        <div data-no-drag className="flex shrink-0 items-center gap-0.5">
          {extraActions}
          <button
            type="button"
            onClick={onToggleMaximize}
            title={t(maximized ? 'window.restore' : 'window.maximize')}
            aria-label={t(maximized ? 'window.restore' : 'window.maximize')}
            className={HEADER_BUTTON_CLASS}
          >
            {maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            title={t('window.close')}
            aria-label={t('window.close')}
            className={cn(
              HEADER_BUTTON_CLASS,
              'hover:bg-destructive/12 hover:text-destructive'
            )}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>

      {!maximized &&
        RESIZE_HANDLES.map(handle => (
          <div
            key={handle.edge}
            aria-hidden="true"
            data-resize-edge={handle.edge}
            {...gestureProps(handle.edge)}
            className={cn('absolute touch-none', handle.className)}
          />
        ))}
    </div>
  )
}
