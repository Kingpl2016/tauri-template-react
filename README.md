# Tauri React Template

<p align="center">
  <img src="public/Icon.svg" width="96" height="96" alt="Orbit Flux Logo" />
</p>

<p align="center">
  <strong>English</strong> · <a href="./README-zh.md">简体中文</a>
</p>

<p align="center">
  A production-ready desktop workbench template built with <strong>Tauri v2</strong>, <strong>React 19</strong>, <strong>TypeScript</strong>, and a <strong>dual-track micro-plugin architecture</strong> (<code>@app/plugin</code> + <code>plugin://</code>).
</p>

![Workbench Overview](docs/assets/workbench-overview.png)

|               Personalization Studio & AI Copilot Windows                |             Orbit Flux Startup Ceremony              |
| :----------------------------------------------------------------------: | :--------------------------------------------------: |
| ![Floating Studio & AI Copilot](docs/assets/floating-studio-copilot.png) | ![Startup Ceremony](docs/assets/splash-ceremony.png) |

|              Light Theme & Command Palette (`Ctrl/Cmd+K`)               |                 Status Bar & Plugin Context Menus                  |
| :---------------------------------------------------------------------: | :----------------------------------------------------------------: |
| ![Light Theme & Command Palette](docs/assets/light-command-palette.png) | ![Workbench & Status Bar Menu](docs/assets/workbench-overview.png) |

## Why This Template?

- **Dual-Track Plugin Architecture** — Supports both compile-time code-split built-in plugins (`src/plugins/*`) and runtime hot-pluggable external plugins (`plugins/*`) with zero-build ESM, sandboxed `<iframe>`, or Web Worker execution.
- **Non-Modal Multi-Window & Dock Shell** — Built-in floating window host (`app.ui.window`) with drag, 8-way resize, maximize, z-order & geometry persistence alongside resizable grid sidebars, Keep-Alive dock tabs, and themed context menus (`app.ui.showContextMenu` / `app.ui.statusBarMenu`).
- **Built-in AI Copilot & Personalization Studio** — Multi-provider AI assistant (streaming `<think>` reasoning, Agent Skills `SKILL.md`, HTTP/SSE MCP, JSON-Schema plugin service discovery) and a 3-column Personalization Studio (13 light/dark theme packs, atmospheric/custom wallpapers, glass blur, native WebView zoom, typography & motion tuning).
- **2-Stage Startup Ceremony & Smart Placement** — Frameless transparent **Orbit Flux** splash window (`1.65s` 3-stage progress) handing off to a `350ms` workbench unfold, centered on the OS primary monitor work area on first launch while remembering user window positions thereafter.
- **Portable App Directories** — `plugins/`, `skills/`, `config/`, `data/`, and `logs/` live alongside the executable when writable, with automatic fallback to OS `app_data_dir()` on read-only installs.
- **Type-Safe Rust–TypeScript Bridge & Quality Gates** — End-to-end typed commands via `tauri-specta`, guarded by ESLint, Prettier, React Compiler, `ast-grep`, `knip`, `jscpd` (`0%` duplication), `clippy`, and Vitest.

## Stack

| Layer    | Technologies                                                                        |
| :------- | :---------------------------------------------------------------------------------- |
| Frontend | React 19 (React Compiler), TypeScript, Vite 8                                       |
| UI       | shadcn/ui v4, Tailwind CSS v4, Lucide React                                         |
| State    | Zustand v5 (sliced store), TanStack Query v5                                        |
| AI       | Vercel AI SDK (`@ai-sdk/*`), MCP Client, Shiki                                      |
| Backend  | Tauri v2, Rust, `tauri-specta`                                                      |
| Quality  | Vitest v4, Testing Library, ESLint, Prettier, `ast-grep`, `knip`, `jscpd`, `clippy` |

## Core Features

- **Micro-Plugin System (`@app/plugin` + `plugin-runtime`)**
  - Auto-discovered built-in plugins under `src/plugins/<name>/index.{ts,tsx}`
  - Runtime external plugins in `<AppRoot>/plugins/<id>/` served over `plugin://`
  - Non-modal floating windows (`app.ui.window`), dockable pages (`app.ui.page`), slots (`app.ui.slot`), activity rail & nested menus
  - Themed right-click context menus (`app.ui.showContextMenu`) and extensible Status Bar context menu (`app.ui.statusBarMenu`)
  - Cross-plugin sticky state (`app.state`), event bus (`app.events`), and JSON-Schema RPC services (`app.services`)
  - Isolated `ErrorBoundary` + 3-crash circuit breaker and per-plugin atomic KV storage (`data/plugins/<id>.json`)
- **Command Palette** (`Cmd+K` / `Ctrl+K`) — Reactive searchable command launcher across core & plugin commands
- **Native Menus, i18n & Shortcuts** — JS-built localized native menus (`en` / `zh`), RTL-friendly logical CSS, and global/plugin shortcuts
- **Portable Preferences & Crash Recovery** — Persisted under `<AppRoot>/config/` and `<AppRoot>/data/recovery/` with atomic file writes

## Project Structure

```text
src/
├── app/                   # Bootstrap, providers, shell (floating-window/, dock/, sidebar/, starter/, titlebar/)
├── core/
│   ├── plugin-api/        # Public plugin SDK contracts (@app/plugin)
│   ├── plugin-runtime/    # Lifecycle, loaders, context/ bridges, plugin-store, ErrorBoundary, EventBus, RPC
│   ├── commands/          # Reactive command registry & core commands
│   ├── command-palette/   # Cmd/Ctrl+K command launcher
│   ├── preferences/       # Preferences dialog & panes (General, Appearance, Plugins, Advanced, About)
│   ├── store/             # Sliced Zustand UI store (layout, dock, window, context-menu, appearance, modal)
│   ├── i18n/              # i18next config, plugin namespace resolver & language init
│   └── tauri/             # tauri-specta bindings, logger, native menu, notifications, recovery
├── plugins/               # Auto-discovered built-in micro-plugins
│   ├── ai-assistant/      # Floating AI Copilot & Settings windows, Skills, MCP & service tools
│   └── personalization/   # 3-column Personalization Studio (13 theme packs, wallpaper, glass, zoom, motion)
├── shared/                # Domain-agnostic components (SidebarNav, SegmentedRadioGroup), hooks & test setup
└── components/ui/         # shadcn/ui primitives (React 19 ref props & use())

src-tauri/src/
├── commands/              # Tauri commands (preferences, notifications, recovery, plugins, startup, workspace)
├── plugins/               # External manifest validator, registry, storage, plugin:// protocol & sandbox bridge
├── utils/                 # AppPaths portable resolver, primary-monitor placement, atomic fs & validation
└── setup.rs               # Plugin registration, startup ceremony watchdog & lifecycle hooks
```

## Quick Start

```bash
# Prerequisites: Node.js 20+, Rust (stable)
# See https://tauri.app/start/prerequisites/ for OS dependencies

npm install
npm run tauri dev
```

To customize the template name, bundle identifier, and shell profile in one step:

```bash
npm run init
```

In development, runtime folders (`plugins/`, `skills/`, `config/`, `data/`, `logs/`) are created under `.app-local/` (gitignored).

## Common Commands

```bash
npm run dev            # Frontend dev server only
npm run tauri dev      # Full Tauri desktop app
npm run plugin:create  # Scaffold a new built-in or external plugin
npm run test:run       # Run frontend unit/component tests
npm run knip           # Check unused files, exports, and dependencies
npm run jscpd          # Check code duplication (0% threshold)
npm run check:all      # Full quality gate (TS, ESLint, ast-grep, Prettier, Rust, tests)
```

> On Windows, if `cargo test --lib` fails with `0xc0000139` due to missing Win32 manifest on lib test harnesses, run `cd src-tauri && cargo test --bin tauri-app`.

## Documentation

- **[Developer Docs](docs/developer/README.md)** — Full architecture index, state management, static analysis & Tauri commands
- **[Plugin Architecture](docs/developer/plugin-architecture.md)** — Authoring built-in & external `plugin://` extensions
- **[Plugin UI & Communication](docs/developer/plugin-ui-adaptation.md)** — Floating windows, dock panels, context menus & cross-plugin RPC
- **[Using This Template](docs/USING_THIS_TEMPLATE.md)** — Template initialization & release checklist
- **[User Guide](docs/userguide/userguide.md)** — End-user documentation template

## License

[MIT](LICENSE.md)
