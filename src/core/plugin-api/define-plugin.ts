import type { PluginDefinition, PluginSetupFn } from './types'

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
