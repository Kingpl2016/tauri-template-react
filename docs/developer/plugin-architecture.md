# Frontend Plugin Architecture & Portable Directory Guide

This document describes the dual-track plugin architecture (`@app/plugin` + `plugin-runtime`) and the portable application directory layout backed by Tauri v2.

## Architecture Overview

### Source Layers

- `src/core/plugin-api/` (`@app/plugin`): Flat public contracts (`definePlugin`, `PluginApp`, `PluginManifest`, `SlotName`, `PluginView`).
- `src/core/plugin-runtime/`: Lifecycle manager, auto-inferred loaders, `PluginSlot`, `PluginBoundary`, `NativeMountHost`, `SandboxedIframeView`, `pluginEventBus`, and `rpc-bridge`.
- `src/plugins/`: Built-in plugins auto-discovered via `import.meta.glob('./*/index.{ts,tsx}')` and code-split by Vite.

### Portable Runtime Directories (`AppPaths`)

Resolved by `src-tauri/src/utils/paths.rs`:

- **Release (writable app directory)**: `<exe_dir>/`
- **Release (read-only install, e.g. Program Files or signed macOS `.app`)**: falls back writable `config/`, `data/`, `plugins/`, and `logs/` to OS `app_data_dir()` while scanning `<exe_dir>/plugins/` read-only.
- **Development (`npm run tauri dev`)**: `<repo>/.app-local/` (gitignored).

```text
<AppRoot>/
├── plugins/               # Drop external plugin folders here
├── config/
│   ├── preferences.json
│   └── plugins.json       # Disabled plugin IDs
├── data/
│   ├── recovery/
│   └── plugins/           # Isolated per-plugin KV files (<plugin-id>.json)
└── logs/
```

- `app.ui.slot('main-content', ...)` / `app.ui.activity(...)` / `app.ui.page('right-sidebar', ...)` / `app.ui.window(...)`: Register rail buttons, docked pages, and non-modal floating windows
- `app.state` / `app.events` / `app.services`: Cross-panel sticky state, pub/sub events, and async RPC services
- See [Plugin UI Adaptation & Communication Guide](./plugin-ui-adaptation.md) for left-button → right-page linkage and bidirectional iframe/worker examples.

## Authoring Modes

### 1. Built-in React Plugin (`src/plugins/<name>/index.tsx`)

No manual registration in `src/plugins/index.ts` is required:

```tsx
import { definePlugin } from '@app/plugin'

export default definePlugin(app => {
  app.commands.add(
    'notes:open',
    'Open Notes',
    () => app.toast('Notes opened'),
    { shortcut: 'mod+shift+n' }
  )

  app.ui.slot('main-content', () => <div className="p-4">Notes</div>)
})
```

### 2. External Zero-Build JS Plugin (`<AppRoot>/plugins/<id>/`)

Minimal 2-file plugin without React or build tooling:

```json
{
  "id": "quick-note",
  "name": "Quick Note",
  "version": "1.0.0",
  "entry": "index.js"
}
```

```js
export default {
  async setup(app) {
    const saved = (await app.storage.get('text')) ?? ''
    app.ui.slot('right-sidebar', ({ container }) => {
      container.innerHTML = `<textarea style="width:100%;height:100%;padding:12px;">${saved}</textarea>`
      const textarea = container.querySelector('textarea')
      const onInput = () => app.storage.set('text', textarea.value)
      textarea.addEventListener('input', onInput)
      return () => textarea.removeEventListener('input', onInput)
    })
  },
}
```

### 3. External Sandboxed Page (`entry: "index.html"`) & Worker (`entry: "*.worker.js"`)

- `.html` entries automatically render inside `<iframe sandbox="allow-scripts allow-forms">` served via `plugin://` with injected `window.AppPlugin` (`toast`, `storage`, `events`, `commands`) and synced CSS theme tokens.
- `.worker.js` entries run inside an isolated Web Worker connected to the same RPC bridge.

## Safety & Fault Isolation

- Every `PluginSlot` item and plugin preference pane is wrapped in `PluginBoundary` (`ErrorBoundary`) + `Suspense` with a 3-crash circuit breaker.
- `plugin://` enforces strict plugin IDs (`^[a-z0-9][a-z0-9_-]{0,63}$`), blocks disabled plugins, and canonicalizes paths to prevent directory traversal.
- `app.storage` persists per-plugin JSON under `data/plugins/<id>.json` using atomic writes and a 5 MB per-plugin limit.
