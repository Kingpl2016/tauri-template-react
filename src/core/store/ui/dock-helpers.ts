import type { RightDockPaneInstance } from './types'

let paneInstanceSeq = 0

export function nextPaneInstanceId(): string {
  paneInstanceSeq += 1
  return `pane-${paneInstanceSeq}-${Date.now().toString(36)}`
}

export interface OpenPaneOptions {
  split?: boolean
  duplicate?: boolean
}

export interface OpenPaneResult<TMode extends string> {
  resolvedId: string
  panes: RightDockPaneInstance[]
  activeInstanceId: string
  mode: TMode
}

export function openDockPaneState<TMode extends string>(params: {
  panes: RightDockPaneInstance[]
  activeInstanceId: string | null
  mode: TMode
  pageKey: string
  maxPanes: number
  preserveInactiveOnDrop?: boolean
  options?: OpenPaneOptions
}): OpenPaneResult<TMode> {
  const {
    panes,
    activeInstanceId,
    mode,
    pageKey,
    maxPanes,
    preserveInactiveOnDrop = false,
    options,
  } = params
  const wantDuplicate = Boolean(options?.duplicate)
  const wantSplit = Boolean(options?.split)

  if (!wantDuplicate) {
    const existing = panes.find(pane => pane.pageKey === pageKey)
    if (existing) {
      const nextPanes = existing.collapsed
        ? panes.map(pane =>
            pane.instanceId === existing.instanceId
              ? { ...pane, collapsed: false }
              : pane
          )
        : panes
      const nextMode = (wantSplit && mode === 'tabs' ? 'split' : mode) as TMode
      return {
        resolvedId: existing.instanceId,
        panes: nextPanes,
        activeInstanceId: existing.instanceId,
        mode: nextMode,
      }
    }
  }

  const instanceId = nextPaneInstanceId()
  let nextPanes: RightDockPaneInstance[] = [
    ...panes,
    { instanceId, pageKey, collapsed: false },
  ]
  if (nextPanes.length > maxPanes) {
    if (preserveInactiveOnDrop) {
      const dropIdx = nextPanes.findIndex(
        p => p.instanceId !== activeInstanceId && p.instanceId !== instanceId
      )
      nextPanes =
        dropIdx !== -1
          ? nextPanes.filter((_, i) => i !== dropIdx)
          : nextPanes.slice(-maxPanes)
    } else {
      nextPanes = nextPanes.slice(-maxPanes)
    }
  }

  const nextMode = (
    (wantSplit || wantDuplicate) && mode === 'tabs' ? 'split' : mode
  ) as TMode

  return {
    resolvedId: instanceId,
    panes: nextPanes,
    activeInstanceId: instanceId,
    mode: nextMode,
  }
}

export function closeDockPaneState(
  panes: RightDockPaneInstance[],
  activeInstanceId: string | null,
  instanceId: string
): { panes: RightDockPaneInstance[]; activeInstanceId: string | null } {
  const nextPanes = panes.filter(pane => pane.instanceId !== instanceId)
  if (nextPanes.length === 0) {
    return { panes: [], activeInstanceId: null }
  }
  const nextActive =
    activeInstanceId === instanceId
      ? (nextPanes[nextPanes.length - 1]?.instanceId ?? null)
      : activeInstanceId
  return { panes: nextPanes, activeInstanceId: nextActive }
}

export function reorderDockPaneState(
  panes: RightDockPaneInstance[],
  instanceId: string,
  direction: 'up' | 'down'
): RightDockPaneInstance[] | null {
  const idx = panes.findIndex(pane => pane.instanceId === instanceId)
  if (idx === -1) return null
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1
  if (targetIdx < 0 || targetIdx >= panes.length) return null
  const nextPanes = [...panes]
  const current = nextPanes[idx]
  const swap = nextPanes[targetIdx]
  if (!current || !swap) return null
  nextPanes[idx] = swap
  nextPanes[targetIdx] = current
  return nextPanes
}

export function replaceDockPanePageState(
  panes: RightDockPaneInstance[],
  instanceId: string,
  pageKey: string,
  uncollapse = false
): RightDockPaneInstance[] {
  return panes.map(pane =>
    pane.instanceId === instanceId
      ? uncollapse
        ? { ...pane, pageKey, collapsed: false }
        : { ...pane, pageKey }
      : pane
  )
}
