import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock matchMedia for tests
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// Mock Tauri APIs for tests
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn().mockResolvedValue(() => {
    // Mock unlisten function
  }),
}))

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn().mockResolvedValue(null),
}))

// Mock typed Tauri bindings (tauri-specta v2.0.0-rc.29 generated)
vi.mock('@/core/tauri/tauri-bindings', () => ({
  commands: {
    greet: vi.fn().mockResolvedValue('Hello, test!'),
    loadPreferences: vi.fn().mockResolvedValue({
      theme: 'system',
      language: null,
      canvasStyle: 'floating',
      accentColor: 'indigo',
      uiDensity: 'default',
      squareCorners: false,
      restoreLayout: true,
      autoCheckUpdates: true,
      notificationsEnabled: true,
      developerMode: false,
      logLevel: 'info',
    }),
    savePreferences: vi.fn().mockResolvedValue(null),
    sendNativeNotification: vi.fn().mockResolvedValue(null),
    saveEmergencyData: vi.fn().mockResolvedValue(null),
    loadEmergencyData: vi.fn().mockResolvedValue(null),
    cleanupOldRecoveryFiles: vi.fn().mockResolvedValue(0),
    getAppPaths: vi.fn().mockResolvedValue({
      root_dir: '/tmp/.app-local',
      plugins_dir: '/tmp/.app-local/plugins',
      bundled_plugins_dir: null,
      skills_dir: '/tmp/.app-local/skills',
      config_dir: '/tmp/.app-local/config',
      data_dir: '/tmp/.app-local/data',
      plugin_data_dir: '/tmp/.app-local/data/plugins',
      logs_dir: '/tmp/.app-local/logs',
      is_portable: true,
    }),
    openPluginsDir: vi.fn().mockResolvedValue(null),
    listExternalPlugins: vi.fn().mockResolvedValue([]),
    setPluginEnabled: vi.fn().mockResolvedValue(null),
    installExternalPlugin: vi.fn().mockRejectedValue(new Error('Not mocked')),
    uninstallExternalPlugin: vi.fn().mockResolvedValue(null),
    pluginStorageGet: vi.fn().mockResolvedValue(null),
    pluginStorageSet: vi.fn().mockResolvedValue(null),
    pluginStorageRemove: vi.fn().mockResolvedValue(null),
    readConfigFile: vi.fn().mockResolvedValue(null),
    writeConfigFile: vi.fn().mockResolvedValue(null),
    openConfigDir: vi.fn().mockResolvedValue(null),
    listSkills: vi.fn().mockResolvedValue([]),
    saveSkill: vi
      .fn()
      .mockImplementation(async (dirName: string, content: string) => ({
        dirName,
        rawContent: content,
        source: 'user',
        dirPath: `/tmp/.app-local/skills/${dirName}`,
        pluginId: null,
      })),
    deleteSkill: vi.fn().mockResolvedValue(null),
    openSkillsDir: vi.fn().mockResolvedValue(null),
    setComplete: vi.fn().mockResolvedValue(null),
  },
}))
