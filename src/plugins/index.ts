import type {
  BuiltinPluginDescriptor,
  PluginDefinition,
  PluginManifest,
} from '@app/plugin'

const discoveredModules = import.meta.glob<{ default: PluginDefinition }>([
  './*/index.ts',
  './*/index.tsx',
])

const discoveredManifests = import.meta.glob<PluginManifest>(
  './*/manifest.json',
  { eager: true, import: 'default' }
)

function buildDiscoveredPlugins(): BuiltinPluginDescriptor[] {
  const descriptors: BuiltinPluginDescriptor[] = []

  for (const [entryPath, loader] of Object.entries(discoveredModules)) {
    const match = /^\.\/([^/]+)\/index\.tsx?$/.exec(entryPath)
    if (!match?.[1]) continue
    const folder = match[1]
    const manifestJson = discoveredManifests[`./${folder}/manifest.json`]

    const manifest: PluginManifest = manifestJson ?? {
      id: folder,
      name: folder,
      version: '0.1.0',
      runtime: 'builtin',
    }

    descriptors.push({
      manifest: {
        ...manifest,
        runtime: 'builtin',
      },
      load: async () => {
        const mod = await loader()
        const def = mod.default
        return typeof def === 'function' ? { setup: def } : def
      },
    })
  }

  return descriptors
}

/**
 * Built-in business micro-plugins entry point.
 * Any folder under `src/plugins/<name>/index.{ts,tsx}` is automatically discovered and code-split.
 * You can also append explicit descriptors below if needed.
 */
export const builtinPlugins: BuiltinPluginDescriptor[] = [
  ...buildDiscoveredPlugins(),
]
