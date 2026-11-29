# Architecture Guide

High-level architectural overview and mental models for this app.

## Philosophy

1. **Clarity over Cleverness** — Predictable patterns over magic
2. **Strict Layer Boundaries** — `shared` → `core` → `plugins` → `app`
3. **Performance by Design** — Selector-based Zustand subscriptions and React Compiler
4. **Security First** — Rust-validated paths, atomic writes, sandboxed external plugins
5. **Dual-Track Extensibility** — Code-split built-in plugins and portable external plugins

## Mental Models

### The "Onion" State Architecture

```text
┌─────────────────────────────────────┐
│           useState                  │  ← Component UI State
│  ┌─────────────────────────────────┐│
│  │          Zustand                ││  ← Global UI & Plugin State
│  │  ┌─────────────────────────────┐││
│  │  │      TanStack Query         │││  ← Persistent / Remote Data
│  │  └─────────────────────────────┘││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

See [state-management.md](./state-management.md) for implementation details.

### Event-Driven & Command-Centric Dispatch

```text
Rust Menu Click  ──▶ Tauri Event ──┐
Keyboard Shortcut ─────────────────┼──▶ Command Registry ──▶ State / Action
Command Palette (Cmd+K) ───────────┘
```

All actions route through [command-system.md](./command-system.md), which notifies React subscribers (`useSyncExternalStore`) when plugins register or unregister commands dynamically.

### Dual-Track Plugin Model

- **Built-in plugins (`src/plugins/<name>/index.tsx`)**: Auto-discovered and code-split via Vite; use `@app/plugin` (`definePlugin`).
- **External plugins (`<AppRoot>/plugins/<id>/`)**: Loaded over custom `plugin://` protocol (`esm` / sandboxed `iframe` / `worker`) with `PluginBoundary` crash isolation and per-plugin KV storage.

See [plugin-architecture.md](./plugin-architecture.md) for full details.

## Core Systems

| System               | Documentation                                      |
| -------------------- | -------------------------------------------------- |
| Plugin Architecture  | [plugin-architecture.md](./plugin-architecture.md) |
| Command System       | [command-system.md](./command-system.md)           |
| Keyboard Shortcuts   | [keyboard-shortcuts.md](./keyboard-shortcuts.md)   |
| Native Menus         | [menus.md](./menus.md)                             |
| Data Persistence     | [data-persistence.md](./data-persistence.md)       |
| Internationalization | [i18n-patterns.md](./i18n-patterns.md)             |
| Cross-Platform       | [cross-platform.md](./cross-platform.md)           |

## Component Hierarchy

```text
MainWindow
├── TitleBar (window controls + titlebar-left / titlebar-right slots)
├── ResizablePanelGroup
│   ├── LeftSideBar (left-sidebar slot)
│   ├── MainWindowContent (main-content slot)
│   └── RightSideBar (right-sidebar slot)
├── StatusBar (conditional: statusbar-left / statusbar-right slots)
└── Global Overlays
    ├── CommandPalette (Cmd/Ctrl+K)
    ├── PreferencesDialog (General, Appearance, Plugins, Advanced + plugin panes)
    ├── PluginSlot (overlays)
    └── Toaster
```

## File Organization

```text
locales/                  # en.json, zh.json
src/
├── app/                  # App.tsx, bootstrap.ts, providers/, shell/, styles/
├── core/
│   ├── plugin-api/       # @app/plugin public contracts
│   ├── plugin-runtime/   # Lifecycle, loaders, PluginSlot, PluginBoundary, EventBus, RPC
│   ├── command-palette/  # Cmd+K dialog
│   ├── commands/         # Reactive command registry & core commands
│   ├── hooks/            # App-level hooks
│   ├── i18n/             # i18next config & language initialization
│   ├── preferences/      # PreferencesDialog & panes/
│   ├── services/         # TanStack Query + Tauri preferences integration
│   ├── store/            # ui-store.ts
│   └── tauri/            # bindings.ts (specta), tauri-bindings.ts, menu, logger, notifications, recovery
├── plugins/              # Auto-discovered built-in plugins
├── shared/               # Reusable hooks, utils, test setup
└── components/ui/        # shadcn/ui components
```

## Portable Runtime Directories (`AppPaths`)

Managed by `src-tauri/src/utils/paths.rs`:

- **Release (writable app dir)**: `<exe_dir>/{plugins,config,data,logs}`
- **Release (read-only install)**: falls back writable `config/`, `data/`, `plugins/`, `logs/` to OS `app_data_dir()` while scanning `<exe_dir>/plugins/` read-only
- **Development (`tauri dev`)**: `<repo>/.app-local/{plugins,config,data,logs}` (gitignored)

## Security Architecture

- **Tauri Capabilities (`src-tauri/capabilities/`)**: Explicit window-scoped permissions.
- **CSP (`src-tauri/tauri.conf.json`)**: Restricts origins to `'self'` plus `plugin:` / `http://plugin.localhost` for isolated external plugins.
- **Rust-First Validation**: Plugin IDs (`^[a-z0-9][a-z0-9_-]{0,63}$`), `canonicalize()` + `starts_with` path containment, and atomic temp-file + rename writes via `utils::fs::atomic_write_string`.
- **Type-Safe Commands**: All Rust commands use `tauri-specta` exported to `src/core/tauri/bindings.ts`.

## Quality Gates

```bash
npm run check:all
```

See [static-analysis.md](./static-analysis.md) for details.
