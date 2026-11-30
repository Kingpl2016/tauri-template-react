import { lazy } from 'react'

export const LazyPersonalizationPanel = lazy(() =>
  import('./PersonalizationPanel').then(m => ({
    default: m.PersonalizationPanel,
  }))
)
