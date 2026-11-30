import { useEffect, useState } from 'react'
import type { PluginApp, WorkspaceSelection } from '@app/plugin'
import type { AiContextItem } from '../types'

/**
 * 将工作区选择转换为 AI 上下文
 * @param sel 工作区选择
 * @returns AI 上下文
 */
function selectionToContext(
  sel: WorkspaceSelection | null
): AiContextItem | null {
  if (!sel?.id) return null
  return {
    id: `selection:${sel.kind}:${sel.id}`,
    pluginId: 'workspace',
    title: sel.label ?? `${sel.kind}:${sel.id}`,
    content: JSON.stringify(sel, null, 2),
  }
}

/**
 * 使用共享 AI 上下文
 * @param app 插件应用实例
 * @returns 共享 AI 上下文
 */
export function useSharedAiContext(app: PluginApp): AiContextItem | null {
  const [sharedContext, setSharedContext] = useState<AiContextItem | null>(
    () =>
      app.state.sharedGet<AiContextItem>('ai:context') ??
      selectionToContext(
        app.state.sharedGet<WorkspaceSelection>('workspace:selection') ?? null
      )
  )

  useEffect(() => {
    const offContext = app.state.sharedSubscribe<AiContextItem>(
      'ai:context',
      ctx => {
        if (ctx) {
          setSharedContext(ctx)
        } else {
          setSharedContext(
            selectionToContext(
              app.state.sharedGet<WorkspaceSelection>('workspace:selection') ??
                null
            )
          )
        }
      }
    )
    const offSelection = app.state.sharedSubscribe<WorkspaceSelection>(
      'workspace:selection',
      sel => {
        if (!app.state.sharedGet<AiContextItem>('ai:context')) {
          setSharedContext(selectionToContext(sel ?? null))
        }
      }
    )
    return () => {
      offContext()
      offSelection()
    }
  }, [app])

  return sharedContext
}
