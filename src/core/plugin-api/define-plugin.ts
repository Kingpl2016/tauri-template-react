import { useTranslation } from 'react-i18next'
import type { PluginApp, PluginDefinition, PluginSetupFn } from './types'

/**
 * Helper to define a plugin using either a setup function or a full definition object.
 *
 * @example
 * export default definePlugin(app => {
 *   app.commands.add('my-cmd', 'Run My Command', () => app.toast('Done!'))
 * })
 */
export function definePlugin(
  input: PluginSetupFn | PluginDefinition
): PluginDefinition {
  if (typeof input === 'function') {
    return { setup: input }
  }
  return input
}

/**
 * React hook for built-in plugins to read translations from their isolated
 * plugin namespace first, falling back to the host `translation` namespace.
 */
export function usePluginTranslation(
  pluginOrId: string | Pick<PluginApp, 'id'>
) {
  const ns = typeof pluginOrId === 'string' ? pluginOrId : pluginOrId.id
  return useTranslation([ns, 'translation'])
}
