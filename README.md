# Tauri React Template

A production-ready desktop application template built with **Tauri v2**, **React 19**, **TypeScript**, and a **dual-track micro-plugin architecture** (`@app/plugin` + `plugin://`).

## Why This Template?

- **Dual-Track Plugin Architecture** — Supports both compile-time code-split built-in plugins (`src/plugins/*`) and runtime hot-pluggable external plugins (`plugins/*`) with zero-build JS, sandboxed `<iframe>`, or Web Worker execution.
- **Portable App Directories** — `plugins/`, `config/`, `data/`, and `logs/` live alongside the executable when writable, with automatic fallback to OS `app_data_dir()` on read-only installs.
- **Type-Safe Rust–TypeScript Bridge** — End-to-end typed commands via `tauri-specta`.
- **Quality Gates Built-In** — ESLint, Prettier, React Compiler, `ast-grep`, `knip`, `jscpd`, `clippy`, and Vitest.
- **Cross-Platform Shell** — Platform-specific title bars, window controls, native i18n menus, and RTL-friendly UI.

## Stack

| Layer    | Technologies                                    |
| -------- | ----------------------------------------------- |
| Frontend | React 19, TypeScript, Vite 8                    |
| UI       | shadcn/ui v4, Tailwind CSS v4, Lucide React     |
| State    | Zustand v5, TanStack Query v5                   |
| Backend  | Tauri v2, Rust, tauri-specta                    |
| Testing  | Vitest v4, Testing Library                      |
| Quality  | ESLint, Prettier, ast-grep, knip, jscpd, clippy |

## Core Features

- **Plugin System (`@app/plugin` + `plugin-runtime`)**
  - Auto-discovered built-in plugins under `src/plugins/<name>/index.{ts,tsx}`
  - Runtime external plugins in `<AppRoot>/plugins/<id>/` served over `plugin://`
  - Isolated `ErrorBoundary` + 3-crash circuit breaker per slot/settings view
  - Lazy activation (`lazy.onCommand` / `lazy.onSlot`) and per-plugin KV storage (`data/plugins/<id>.json`)
  - Built-in **Plugins** manager in Preferences (open folder, install from folder, enable/disable, reload, uninstall)
- **Command Palette** (`Cmd+K` / `Ctrl+K`) — Reactive searchable command launcher
- **Native Menus & Shortcuts** — JS-built i18n menus + global/plugin keyboard shortcuts
- **Preferences System** — Persisted to `<AppRoot>/config/preferences.json`
- **Slot-Based Shell** — Titlebar, collapsible sidebars (`Cmd/Ctrl+1`, `Cmd/Ctrl+2`), main content, conditional status bar, and overlays
- **Theme, Logging & Crash Recovery** — Light/dark/system theme, structured logging, atomic file writes

## Project Structure

```text
src/
├── app/                   # App bootstrap, providers, shell (dock/, sidebar/, starter/, titlebar/), styles
├── core/
│   ├── plugin-api/        # Public plugin contracts (@app/plugin)
│   ├── plugin-runtime/    # Lifecycle, loaders, context/ bridges, plugin-store, ErrorBoundary, EventBus, RPC bridge
│   ├── commands/          # Reactive command registry & core commands
│   ├── command-palette/   # Cmd+K launcher
│   ├── preferences/       # Preferences dialog & built-in panes (General, Appearance, Plugins, Advanced, About)
│   ├── store/             # Sliced Zustand UI store (ui-store.ts + ui/slices/)
│   ├── i18n/              # i18next config & language init
│   └── tauri/             # Generated bindings, logger, menu, notifications, recovery
├── plugins/               # Auto-discovered built-in micro-plugins (ai-assistant/, personalization/)
├── shared/                # Domain-agnostic components (SegmentedRadioGroup), hooks, helpers, Vitest setup
└── components/ui/         # shadcn/ui primitives (React 19 ref props & use())

src-tauri/src/
├── commands/              # Tauri commands (preferences, notifications, recovery, plugins)
├── plugins/               # External manifest validator, registry, storage, plugin:// protocol
└── utils/                 # Unified AppPaths resolver, atomic fs helpers, platform utils
```

## Quick Start

```bash
# Prerequisites: Node.js 20+, Rust (stable)
# See https://tauri.app/start/prerequisites/ for OS dependencies

npm install
npm run tauri dev
```

In development, runtime folders (`plugins/`, `config/`, `data/`, `logs/`) are created under `.app-local/` (gitignored).

## Common Commands

```bash
npm run dev            # Frontend dev server only
npm run tauri dev      # Full Tauri desktop app
npm run test:run       # Run frontend unit/component tests
npm run knip           # Check unused files, exports, and dependencies
npm run jscpd          # Check code duplication (0% threshold)
npm run check:all      # Full quality gate (TS, ESLint, ast-grep, Prettier, Rust, tests)
```

> On Windows, if `cargo test --lib` fails with `0xc0000139` due to missing Win32 manifest on lib test harnesses, run `cd src-tauri && cargo test --bin tauri-app`.

## Documentation

- **[Developer Docs](docs/developer/README.md)** — Architecture, plugin guide, state management, Tauri commands
- **[Plugin Architecture](docs/developer/plugin-architecture.md)** — Writing built-in & external plugins
- **[Using This Template](docs/USING_THIS_TEMPLATE.md)** — Template setup & customization checklist
- **[User Guide](docs/userguide/userguide.md)** — End-user documentation template

## License

[MIT](LICENSE.md)
