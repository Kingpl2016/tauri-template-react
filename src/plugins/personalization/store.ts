import { create } from 'zustand'
import type { PluginApp } from '@app/plugin'
import { applyPersonalizationToDocument } from './apply-theme'
import {
  DEFAULT_PERSONALIZATION_CONFIG,
  normalizePersonalizationConfig,
  type PersonalizationConfig,
} from './types'

export const PERSONALIZATION_CACHE_KEY = 'app.personalization.v1'
const PORTABLE_CONFIG_NAME = 'personalization'

function readCachedConfig(): PersonalizationConfig {
  try {
    const raw = window.localStorage.getItem(PERSONALIZATION_CACHE_KEY)
    if (!raw) return { ...DEFAULT_PERSONALIZATION_CONFIG }
    return normalizePersonalizationConfig(JSON.parse(raw) as unknown)
  } catch {
    return { ...DEFAULT_PERSONALIZATION_CONFIG }
  }
}

function writeCachedConfig(config: PersonalizationConfig): void {
  try {
    window.localStorage.setItem(
      PERSONALIZATION_CACHE_KEY,
      JSON.stringify(config)
    )
  } catch {
    // Ignore storage errors
  }
}

interface PersonalizationState {
  config: PersonalizationConfig
  hydrated: boolean
  appRef: PluginApp | null

  bindApp: (app: PluginApp) => void
  hydrate: (app: PluginApp) => Promise<void>
  updateConfig: (patch: Partial<PersonalizationConfig>) => void
  replaceConfig: (next: PersonalizationConfig) => void
  resetConfig: () => void
  exportJson: () => string
  importJson: (raw: string) => { ok: boolean; error?: string }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

function persistPortable(app: PluginApp | null, config: PersonalizationConfig) {
  writeCachedConfig(config)
  if (!app) return
  if (saveTimer !== null) {
    clearTimeout(saveTimer)
  }
  saveTimer = setTimeout(() => {
    saveTimer = null
    void app.config.set(PORTABLE_CONFIG_NAME, config).catch(error => {
      app.logger.warn('Failed to write config/personalization.json', { error })
    })
  }, 250)
}

const initialConfig = readCachedConfig()

export const usePersonalizationStore = create<PersonalizationState>()(
  (set, get) => ({
    config: initialConfig,
    hydrated: false,
    appRef: null,

    bindApp: app => {
      set({ appRef: app })
      applyPersonalizationToDocument(get().config)
    },

    hydrate: async app => {
      try {
        const portable = await app.config.get<unknown>(PORTABLE_CONFIG_NAME)
        if (portable) {
          const normalized = normalizePersonalizationConfig(portable)
          writeCachedConfig(normalized)
          applyPersonalizationToDocument(normalized)
          set({ config: normalized, hydrated: true })
          return
        }
      } catch (error) {
        app.logger.warn('Failed to load config/personalization.json', { error })
      }
      applyPersonalizationToDocument(get().config)
      set({ hydrated: true })
    },

    updateConfig: patch => {
      const next = normalizePersonalizationConfig({
        ...get().config,
        ...patch,
      })
      applyPersonalizationToDocument(next)
      persistPortable(get().appRef, next)
      set({ config: next })
    },

    replaceConfig: next => {
      const normalized = normalizePersonalizationConfig(next)
      applyPersonalizationToDocument(normalized)
      persistPortable(get().appRef, normalized)
      set({ config: normalized })
    },

    resetConfig: () => {
      const reset = { ...DEFAULT_PERSONALIZATION_CONFIG }
      applyPersonalizationToDocument(reset)
      persistPortable(get().appRef, reset)
      set({ config: reset })
    },

    exportJson: () => JSON.stringify(get().config, null, 2),

    importJson: raw => {
      try {
        const parsed = JSON.parse(raw) as unknown
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { ok: false, error: 'Invalid JSON object' }
        }
        const normalized = normalizePersonalizationConfig(parsed)
        get().replaceConfig(normalized)
        return { ok: true }
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    },
  })
)
