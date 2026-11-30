import i18n, { type TFunction } from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../../../locales/en.json'
import zh from '../../../locales/zh.json'

const resources = {
  en: { translation: en },
  zh: { translation: zh },
}

export const languageDisplayNames: Record<string, string> = {
  en: 'English',
  zh: '简体中文',
}

// RTL language detection (includes languages not yet in resources for future expansion)
const rtlLanguages = ['ar', 'he', 'fa', 'ur']

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already escapes
  },
})

// Check if a language is RTL (supports regional subtags like "ar-SA")
export const isRTL = (lng: string): boolean => {
  const base = lng.split('-')[0]?.toLowerCase() ?? lng.toLowerCase()
  return rtlLanguages.includes(base)
}

// Update document direction and lang on language change
i18n.on('languageChanged', lng => {
  document.documentElement.dir = isRTL(lng) ? 'rtl' : 'ltr'
  document.documentElement.lang = lng
})

export default i18n

// Export for use in non-React contexts (like menu building)
export { i18n }

// Helper to get available languages
export const availableLanguages = Object.keys(resources)

/**
 * Resolves a plugin-contributed i18n key inside `[pluginId, 'translation']`,
 * falling back to the provided plain-text label when absent.
 */
export function resolvePluginText(
  t: TFunction,
  pluginId: string | undefined,
  key: string | undefined,
  fallback: string
): string {
  if (!key) return fallback
  if (pluginId) {
    const namespacedKey = `${pluginId}:${key}`
    const namespaced = t(namespacedKey)
    if (namespaced && namespaced !== namespacedKey && namespaced !== key) {
      return namespaced
    }
  }
  const translated = t(key)
  if (translated && translated !== key) {
    return translated
  }
  return fallback
}

/**
 * Resolves localized `nameI18n` / `descriptionI18n` fields from a plugin manifest.
 */
export function resolveManifestText(
  i18nMap: Record<string, string> | null | undefined,
  fallback: string,
  lng: string
): string {
  if (!i18nMap) return fallback
  const exact = i18nMap[lng]
  if (exact) return exact
  const base = lng.split('-')[0]
  if (base && i18nMap[base]) return i18nMap[base]
  return fallback
}
