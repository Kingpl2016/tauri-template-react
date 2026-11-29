/**
 * Re-export generated Tauri bindings with project conventions.
 *
 * `tauri-specta` v2.0.0-rc.29 generates typed `commands` that return `Promise<T>` directly
 * and reject on Rust `Err`.
 */

export { commands } from './bindings'
export type {
  AppPathsInfo,
  AppPreferences,
  ExternalPluginManifest,
  ExternalPluginMeta,
  RecoveryError,
  SkillFileEntry,
  Value as JsonValue,
} from './bindings'
