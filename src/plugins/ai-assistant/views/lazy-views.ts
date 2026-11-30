import { lazy } from 'react'

export const LazyAiCopilotView = lazy(() =>
  import('./AiCopilotView').then(m => ({ default: m.AiCopilotView }))
)

export const LazyAiSettingsPane = lazy(() =>
  import('./AiSettingsPane').then(m => ({ default: m.AiSettingsPane }))
)
