#!/usr/bin/env node

import fs from 'fs'
import path from 'path'
import { REPO_ROOT, parseCliArgs } from './lib/utils.js'

const { positionals, flags } = parseCliArgs(process.argv.slice(2))

if (flags.help) {
  console.log(`
Usage: node scripts/create-plugin.js <plugin-id> [options]

Options:
  --type <kind>      builtin | esm | iframe | worker (default: esm)
  --name <title>     Human-readable plugin name (default: derived from id)
  --slot <slotName>  Default slot for iframe plugins (default: main-content)
  --dir <path>       Parent directory for external plugins (default: external-plugins)
  --author <name>    Author name
  --help             Show this help message
`)
  process.exit(0)
}

const VALID_TYPES = new Set(['builtin', 'esm', 'iframe', 'worker'])
const pluginId =
  positionals[0] || (typeof flags.id === 'string' ? flags.id : '')
const pluginType = typeof flags.type === 'string' ? flags.type : 'esm'

if (!pluginId || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(pluginId)) {
  console.error(
    '❌ Invalid or missing plugin id. Must match ^[a-z0-9][a-z0-9_-]{0,63}$ (e.g. my-chart-plugin).'
  )
  process.exit(1)
}

if (!VALID_TYPES.has(pluginType)) {
  console.error(
    `❌ Invalid --type "${pluginType}". Choose one of: builtin, esm, iframe, worker`
  )
  process.exit(1)
}

function toDisplayName(id) {
  return id
    .split(/[-_]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

const displayName =
  typeof flags.name === 'string' ? flags.name : toDisplayName(pluginId)
const author = typeof flags.author === 'string' ? flags.author : 'Plugin Author'
const slotName = typeof flags.slot === 'string' ? flags.slot : 'main-content'

const targetDir =
  pluginType === 'builtin'
    ? path.join(REPO_ROOT, 'src', 'plugins', pluginId)
    : path.resolve(
        REPO_ROOT,
        typeof flags.dir === 'string' ? flags.dir : 'external-plugins',
        pluginId
      )

if (fs.existsSync(targetDir)) {
  console.error(`❌ Target directory already exists: ${targetDir}`)
  process.exit(1)
}

function writeFile(relPath, content) {
  const fullPath = path.join(targetDir, relPath)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  fs.writeFileSync(fullPath, content, 'utf8')
}

function sdkDependencyRef() {
  const sdkDir = path.join(REPO_ROOT, 'packages', 'plugin-sdk')
  const rel = path.relative(targetDir, sdkDir).replace(/\\/g, '/')
  return `file:${rel}`
}

function createBuiltinPlugin() {
  writeFile(
    'manifest.json',
    JSON.stringify(
      {
        id: pluginId,
        name: displayName,
        version: '0.1.0',
        description: `${displayName} built-in plugin`,
        author,
        runtime: 'builtin',
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'locales/en.json',
    JSON.stringify(
      {
        title: displayName,
        greeting: `Hello from ${displayName}`,
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'locales/zh.json',
    JSON.stringify(
      {
        title: displayName,
        greeting: `来自 ${displayName} 的问候`,
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'index.tsx',
    `import { Puzzle } from 'lucide-react'
import { definePlugin } from '@app/plugin'
import en from './locales/en.json'
import zh from './locales/zh.json'

export default definePlugin(app => {
  app.i18n.addResources({ en, zh })

  function PluginMainView() {
    return (
      <div className="flex h-full flex-col gap-3 p-6">
        <h2 className="text-base font-semibold">{app.i18n.t('title')}</h2>
        <p className="text-sm text-muted-foreground">
          {app.i18n.t('greeting')}
        </p>
      </div>
    )
  }

  const mainPage = app.ui.page('main-content', {
    id: 'home',
    title: displayName,
    titleKey: 'title',
    icon: Puzzle,
    view: PluginMainView,
  })

  app.ui.activity({
    id: 'entry',
    label: displayName,
    labelKey: 'title',
    icon: Puzzle,
    onClick: () => mainPage.activate(),
  })
})
`
  )
}

function createExternalEsmPlugin() {
  writeFile(
    'manifest.json',
    JSON.stringify(
      {
        id: pluginId,
        name: displayName,
        version: '0.1.0',
        entry: 'index.js',
        runtime: 'esm',
        description: `${displayName} external ESM plugin`,
        author,
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'package.json',
    JSON.stringify(
      {
        name: `plugin-${pluginId}`,
        version: '0.1.0',
        private: true,
        type: 'module',
        scripts: {
          dev: 'vite build --watch',
          build: 'tsc --noEmit && vite build',
        },
        dependencies: {
          '@app/plugin-sdk': sdkDependencyRef(),
          react: '^19.3.1',
          'react-dom': '^19.3.1',
        },
        devDependencies: {
          '@types/react': '^19.3.0',
          '@types/react-dom': '^19.3.0',
          '@vitejs/plugin-react': '^6.1.2',
          typescript: '^6.0.3',
          vite: '^8.3.5',
        },
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ['src'],
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'vite.config.ts',
    `import fs from 'fs'
import path from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function inlineCssAndCopyManifest(): Plugin {
  return {
    name: 'tauri-external-esm-plugin',
    generateBundle(_, bundle) {
      let cssText = ''
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.css') && chunk.type === 'asset') {
          cssText += String(chunk.source) + '\\n'
          delete bundle[fileName]
        }
      }
      if (cssText) {
        const entry = Object.values(bundle).find(
          item => item.type === 'chunk' && item.isEntry
        )
        if (entry && entry.type === 'chunk') {
          const injector = \`(function(){if(typeof document==='undefined')return;var id='plugin-style-${pluginId}';var el=document.getElementById(id);if(!el){el=document.createElement('style');el.id=id;document.head.appendChild(el);}el.textContent=\${JSON.stringify(cssText)};})();\\n\`
          entry.code = injector + entry.code
        }
      }
    },
    writeBundle() {
      const src = path.resolve(import.meta.dirname, 'manifest.json')
      const dest = path.resolve(import.meta.dirname, 'dist/manifest.json')
      fs.copyFileSync(src, dest)
    },
  }
}

export default defineConfig({
  plugins: [react(), inlineCssAndCopyManifest()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: path.resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
  },
})
`
  )

  writeFile(
    'src/styles.css',
    `.${pluginId}-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 20px;
  color: var(--foreground);
}

.${pluginId}-card {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px;
  background: var(--card, transparent);
}
`
  )

  writeFile(
    'src/App.tsx',
    `import { useState } from 'react'
import type { ExternalPluginApp } from '@app/plugin-sdk'

interface AppProps {
  app: ExternalPluginApp
  theme: 'light' | 'dark'
}

export function App({ app, theme }: AppProps) {
  const [count, setCount] = useState(0)

  const handleSave = async () => {
    const next = count + 1
    setCount(next)
    await app.storage.set('count', next)
    app.toast(\`Saved count: \${next}\`, 'success')
  }

  return (
    <div className="${pluginId}-root">
      <div className="${pluginId}-card">
        <h3 style={{ fontWeight: 600, marginBottom: 6 }}>${displayName}</h3>
        <p style={{ fontSize: 12, opacity: 0.75 }}>
          External ESM + React 19 bundle · Theme: {theme}
        </p>
        <button
          type="button"
          onClick={() => void handleSave()}
          style={{
            marginTop: 12,
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid var(--border)',
            cursor: 'pointer',
          }}
        >
          Clicked {count} times
        </button>
      </div>
    </div>
  )
}
`
  )

  writeFile(
    'src/index.ts',
    `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createMountedView,
  defineExternalPlugin,
} from '@app/plugin-sdk'
import { App } from './App'
import './styles.css'

export default defineExternalPlugin({
  setup(app) {
    const page = app.ui.page('main-content', {
      id: 'main',
      title: '${displayName}',
      view: createMountedView(({ container, theme }) => {
        const root = createRoot(container)
        root.render(createElement(App, { app, theme }))
        return () => root.unmount()
      }),
    })

    const disposeActivity = app.ui.activity({
      id: 'entry',
      label: '${displayName}',
      iconText: '${displayName.slice(0, 2).toUpperCase()}',
      onClick: () => page.activate(),
    })

    return () => {
      disposeActivity()
      page.dispose()
    }
  },
})
`
  )
}

function createExternalIframePlugin() {
  writeFile(
    'manifest.json',
    JSON.stringify(
      {
        id: pluginId,
        name: displayName,
        version: '0.1.0',
        entry: 'index.html',
        runtime: 'iframe',
        slot: slotName,
        description: `${displayName} external sandboxed iframe plugin`,
        author,
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'package.json',
    JSON.stringify(
      {
        name: `plugin-${pluginId}`,
        version: '0.1.0',
        private: true,
        type: 'module',
        scripts: {
          dev: 'vite build --watch',
          build: 'tsc --noEmit && vite build',
        },
        dependencies: {
          '@app/plugin-sdk': sdkDependencyRef(),
          react: '^19.3.1',
          'react-dom': '^19.3.1',
        },
        devDependencies: {
          '@types/react': '^19.3.0',
          '@types/react-dom': '^19.3.0',
          '@vitejs/plugin-react': '^6.1.2',
          typescript: '^6.0.3',
          vite: '^8.3.5',
        },
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ['src'],
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'vite.config.ts',
    `import fs from 'fs'
import path from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function copyManifest(): Plugin {
  return {
    name: 'copy-plugin-manifest',
    writeBundle() {
      fs.copyFileSync(
        path.resolve(import.meta.dirname, 'manifest.json'),
        path.resolve(import.meta.dirname, 'dist/manifest.json')
      )
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), copyManifest()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
`
  )

  writeFile(
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${displayName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
  )

  writeFile(
    'src/App.tsx',
    `import { useEffect, useState } from 'react'
import { getAppPluginBridge, observeHostTheme } from '@app/plugin-sdk'

export function App() {
  const bridge = getAppPluginBridge()
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [note, setNote] = useState('')

  useEffect(() => observeHostTheme(setTheme), [])

  useEffect(() => {
    void bridge.storage.get<string>('note', '').then(val => {
      if (val !== null) setNote(val)
    })
  }, [bridge])

  const handleSave = async () => {
    await bridge.storage.set('note', note)
    await bridge.toast('Saved from iframe plugin', 'success')
  }

  return (
    <div
      style={{
        padding: 20,
        color: 'var(--foreground, #111827)',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>${displayName}</h2>
      <p style={{ margin: '0 0 12px', fontSize: 12, opacity: 0.75 }}>
        Sandboxed Iframe · Theme: {theme} · Lang: {bridge.i18n.getLanguage()}
      </p>
      <textarea
        value={note}
        onChange={e => setNote(e.target.value)}
        rows={5}
        style={{
          width: '100%',
          padding: 10,
          borderRadius: 8,
          border: '1px solid var(--border, #e5e7eb)',
          background: 'var(--background, transparent)',
          color: 'inherit',
        }}
      />
      <button
        type="button"
        onClick={() => void handleSave()}
        style={{
          marginTop: 10,
          padding: '6px 14px',
          borderRadius: 6,
          border: '1px solid var(--border, #e5e7eb)',
          cursor: 'pointer',
        }}
      >
        Save Note
      </button>
    </div>
  )
}
`
  )

  writeFile(
    'src/main.tsx',
    `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
`
  )
}

function createExternalWorkerPlugin() {
  writeFile(
    'manifest.json',
    JSON.stringify(
      {
        id: pluginId,
        name: displayName,
        version: '0.1.0',
        entry: 'index.worker.js',
        runtime: 'worker',
        description: `${displayName} headless Web Worker plugin`,
        author,
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'package.json',
    JSON.stringify(
      {
        name: `plugin-${pluginId}`,
        version: '0.1.0',
        private: true,
        type: 'module',
        scripts: {
          dev: 'vite build --watch',
          build: 'tsc --noEmit && vite build',
        },
        dependencies: {
          '@app/plugin-sdk': sdkDependencyRef(),
        },
        devDependencies: {
          typescript: '^6.0.3',
          vite: '^8.3.5',
        },
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          lib: ['ES2022', 'WebWorker'],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ['src'],
      },
      null,
      2
    ) + '\n'
  )

  writeFile(
    'vite.config.ts',
    `import fs from 'fs'
import path from 'path'
import { defineConfig, type Plugin } from 'vite'

function copyManifest(): Plugin {
  return {
    name: 'copy-plugin-manifest',
    writeBundle() {
      fs.copyFileSync(
        path.resolve(import.meta.dirname, 'manifest.json'),
        path.resolve(import.meta.dirname, 'dist/manifest.json')
      )
    },
  }
}

export default defineConfig({
  plugins: [copyManifest()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: path.resolve(import.meta.dirname, 'src/worker.ts'),
      formats: ['es'],
      fileName: () => 'index.worker.js',
    },
  },
})
`
  )

  writeFile(
    'src/worker.ts',
    `import { createWorkerBridge } from '@app/plugin-sdk'

const bridge = createWorkerBridge()

void bridge.logger.info('${displayName} worker started')

bridge.events.on<{ action?: string }>('${pluginId}:ping', async payload => {
  await bridge.toast(\`Worker received: \${payload?.action ?? 'ping'}\`, 'info')
})
`
  )
}

if (pluginType === 'builtin') createBuiltinPlugin()
else if (pluginType === 'esm') createExternalEsmPlugin()
else if (pluginType === 'iframe') createExternalIframePlugin()
else createExternalWorkerPlugin()

console.log(`\n✅ Created ${pluginType} plugin "${pluginId}" at:`)
console.log(`   ${targetDir}\n`)
if (pluginType === 'builtin') {
  console.log(
    '   Auto-discovered by src/plugins/index.ts. Run npm run tauri:dev to test.'
  )
} else {
  console.log('   Next steps:')
  console.log(`   1. cd ${path.relative(REPO_ROOT, targetDir) || targetDir}`)
  console.log('   2. npm install')
  console.log('   3. From repo root: npm run plugin:build')
  console.log(
    '      (Outputs built plugin to .app-local/plugins/ for live dev testing)'
  )
}
