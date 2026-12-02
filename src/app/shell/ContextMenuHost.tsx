import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { Kbd } from '@/components/ui/kbd'
import {
  type ResolvedContextMenuActionItem,
  type ResolvedContextMenuEntry,
  useUIStore,
} from '@/core/store/ui-store'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'
import { cn } from '@/shared/lib/utils'

const VIEWPORT_PADDING = 8

function isActionEntry(
  entry: ResolvedContextMenuEntry
): entry is ResolvedContextMenuActionItem {
  return !('type' in entry)
}

function formatComboDisplay(
  platform: ReturnType<typeof usePlatform>,
  combo: string
): string {
  const trimmed = combo.trim()
  const lower = trimmed.toLowerCase()
  if (lower.startsWith('mod+')) {
    const rest = trimmed
      .slice(4)
      .split('+')
      .map(part =>
        part.length === 1
          ? part.toUpperCase()
          : part.charAt(0).toUpperCase() + part.slice(1)
      )
      .join('+')
    return formatShortcut(platform, rest)
  }
  return trimmed
}

/**
 * Renders the active themed right-click context menu for shell zones (e.g.
 * StatusBar) and plugins (`app.ui.showContextMenu`).
 */
export function ContextMenuHost() {
  const menu = useUIStore(state => state.activeContextMenu)
  if (!menu || menu.entries.length === 0) {
    return null
  }
  return (
    <ContextMenuPopup
      key={`${menu.x}:${menu.y}`}
      x={menu.x}
      y={menu.y}
      entries={menu.entries}
    />
  )
}

function ContextMenuPopup({
  x,
  y,
  entries,
}: {
  x: number
  y: number
  entries: readonly ResolvedContextMenuEntry[]
}) {
  const platform = usePlatform()
  const menuRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState({ left: x, top: y })
  const [focusedActionIdx, setFocusedActionIdx] = useState(-1)

  const actionableItems = entries.filter(
    (entry): entry is ResolvedContextMenuActionItem =>
      isActionEntry(entry) && !entry.disabled
  )
  const hasAnyCheckOrIcon = entries.some(
    entry =>
      isActionEntry(entry) &&
      (entry.checked !== undefined || entry.icon !== undefined)
  )

  useLayoutEffect(() => {
    const el = menuRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const nextLeft =
      x + rect.width + VIEWPORT_PADDING > vw
        ? Math.max(VIEWPORT_PADDING, vw - rect.width - VIEWPORT_PADDING)
        : Math.max(VIEWPORT_PADDING, x)
    const nextTop =
      y + rect.height + VIEWPORT_PADDING > vh
        ? Math.max(VIEWPORT_PADDING, y - rect.height)
        : Math.max(VIEWPORT_PADDING, y)
    setCoords({ left: nextLeft, top: nextTop })
    el.focus()
  }, [x, y, entries.length])

  useEffect(() => {
    const dismiss = () => useUIStore.getState().closeContextMenu()
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return
      dismiss()
    }
    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('resize', dismiss)
    window.addEventListener('blur', dismiss)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('blur', dismiss)
    }
  }, [])

  const triggerItem = (item: ResolvedContextMenuActionItem) => {
    if (item.disabled) return
    useUIStore.getState().closeContextMenu(item.id)
    void item.onSelect()
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      data-testid="app-context-menu"
      style={{ left: coords.left, top: coords.top, zIndex: 120 }}
      onContextMenu={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          useUIStore.getState().closeContextMenu()
          return
        }
        if (actionableItems.length === 0) return
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setFocusedActionIdx(prev => (prev + 1) % actionableItems.length)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          setFocusedActionIdx(prev =>
            prev <= 0 ? actionableItems.length - 1 : prev - 1
          )
        } else if (event.key === 'Enter' && focusedActionIdx >= 0) {
          event.preventDefault()
          const target = actionableItems[focusedActionIdx]
          if (target) triggerItem(target)
        }
      }}
      className="fixed max-h-[75vh] min-w-52 max-w-72 animate-in overflow-y-auto rounded-xl border border-border/80 bg-popover p-1 text-xs text-popover-foreground shadow-xl outline-none duration-100 fade-in zoom-in-95 select-none"
    >
      {entries.map((entry, index) => {
        if ('type' in entry) {
          if (entry.type === 'separator') {
            return (
              <div
                key={`sep-${index}`}
                role="separator"
                className="my-1 h-px bg-border/60"
              />
            )
          }
          return (
            <div
              key={`lbl-${index}`}
              className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
            >
              {entry.label}
            </div>
          )
        }

        const Icon = entry.icon
        const actionIdx = actionableItems.indexOf(entry)
        const isFocused = actionIdx !== -1 && actionIdx === focusedActionIdx

        return (
          <button
            key={entry.id}
            type="button"
            role={entry.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={entry.checked}
            disabled={entry.disabled}
            onMouseEnter={() => {
              if (actionIdx !== -1) setFocusedActionIdx(actionIdx)
            }}
            onClick={() => triggerItem(entry)}
            className={cn(
              'flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-start transition-colors',
              entry.disabled
                ? 'pointer-events-none opacity-45'
                : entry.danger
                  ? 'text-destructive hover:bg-destructive/12'
                  : 'text-popover-foreground hover:bg-accent hover:text-accent-foreground',
              isFocused && !entry.disabled && 'bg-accent text-accent-foreground'
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {hasAnyCheckOrIcon && (
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {entry.checked ? (
                    <Check className="h-3.5 w-3.5 text-brand" />
                  ) : Icon ? (
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : null}
                </span>
              )}
              <span className="truncate">{entry.label}</span>
            </span>

            {entry.shortcut && (
              <Kbd className="shrink-0">
                {formatComboDisplay(platform, entry.shortcut)}
              </Kbd>
            )}
          </button>
        )
      })}
    </div>
  )
}
