# AI Agent Instructions

## Overview

This repository is a reusable micro-plugin Tauri v2 + React 19 template with strict layered architecture and dual-track (built-in + external `plugin://`) extensibility.

## Project Structure & Layered Architecture

```text
src/
├── app/                   # Application assembly (bootstrap, providers, window shell, styles)
│   ├── providers/         # AppProviders, ThemeProvider (batched preference sync), ErrorBoundary
│   └── shell/             # MainWindow, WorkbenchLayoutGrid, StatusBar, dock/, sidebar/, starter/, titlebar/
├── core/
│   ├── plugin-api/        # Public plugin SDK (@app/plugin)
│   ├── plugin-runtime/    # Lifecycle, loaders, context/ bridges, plugin-store, ErrorBoundary, EventBus, RPC bridge
│   ├── commands/          # Reactive command registry & core commands
│   ├── command-palette/   # Cmd+K command palette
│   ├── preferences/       # PreferencesDialog & built-in panes (General, Appearance, Plugins, Advanced, About)
│   ├── store/             # Sliced Zustand UI store (ui-store.ts + ui/slices/, ui/dock-helpers.ts)
│   ├── i18n/              # i18next config, resolvePluginText, locale init
│   └── tauri/             # tauri-specta bindings, menu, logger, notifications, recovery
├── plugins/               # Auto-discovered built-in plugins (src/plugins/<name>/index.{ts,tsx})
│   ├── ai-assistant/      # Copilot view, modular settings/ tabs, state/ runner, model & MCP services
│   └── personalization/   # Theme packs, presets, modular panel/ tabs
├── shared/                # Domain-agnostic components (SegmentedRadioGroup), hooks, utilities, test setup
└── components/ui/         # shadcn/ui primitives (React 19 ref props & use())

src-tauri/src/
├── commands/              # Tauri commands (preferences, notifications, recovery, plugins, startup, workspace)
├── plugins/               # External plugin manifest, registry, storage, plugin:// protocol & bridge
├── utils/                 # AppPaths (portable dirs), atomic fs helpers, opener, input validation
├── error.rs               # Unified AppError domain error enum
└── setup.rs               # Plugin registration, logging, startup hooks, and lifecycle events
```

### Dependency Boundaries (CRITICAL)

- `shared/` & `components/ui/`: Base layer — never import from `core/`, `plugins/`, or `app/`
- `core/`: Kernel & system layer — only imports from `shared/` and `components/ui/`; never import from `plugins/` or `app/`
- `plugins/`: Feature micro-plugins — integrate via `@app/plugin` (`definePlugin`); auto-discovered under `src/plugins/<feature>/index.{ts,tsx}`; never deep-import internals of sibling plugins
- `app/`: Top-level composition — wires `core/` and `plugins/` together

### Micro-Plugin Extension Points

Built-in plugins live under `src/plugins/<feature>/index.tsx` (auto-discovered and code-split by `src/plugins/index.ts`). External zero-build/sandboxed plugins live under `<AppRoot>/plugins/<id>/` (`.app-local/plugins/` in dev):

- `app.ui.slot(slot, view, { id, order })` / `app.ui.mount(slot, mountFn, { id, order })`: Inject into `titlebar-left`, `titlebar-right`, `left-sidebar`, `right-sidebar`, `main-content`, `statusbar-left`, `statusbar-right`, or `overlays`
- `app.ui.window({ id, title, view, defaultSize, minSize, placement })`: Register a non-modal, draggable & resizable floating window
- `app.ui.statusBarMenu({ id, label, icon, shortcut, checked, onSelect })` / `app.ui.showContextMenu(entries, { x, y })`: Extend the Status Bar right-click menu or pop up themed context menus anywhere
- `app.commands.add(id, label, run, { shortcut, description, group, icon })`
- `app.ui.settings(label, view, { id, icon, order })` / `app.events.on/emit` / `app.storage.get/set/remove` / `app.i18n.add(lng, resources)`

### Testing Convention

- Colocate unit/component tests inside `__tests__/` subdirectories next to their modules (e.g. `src/core/plugin-runtime/__tests__/plugin-runtime.test.tsx`)

## Core Rules

### New Sessions

- Review `docs/developer/architecture-guide.md` and `docs/developer/plugin-architecture.md`
- Check `docs/developer/README.md` for the full documentation index

### Development Practices

**CRITICAL:** Follow these strictly:

0. **Use npm only**: Always use `npm install`, `npm run`, etc. (not `pnpm`)
1. **Read Before Editing**: Always read files first to understand context
2. **Follow Established Patterns**: Use patterns from this file and `docs/developer/`
3. **Senior Architect Mindset**: Consider performance, maintainability, testability
4. **Batch Operations**: Use multiple tool calls in single responses
5. **Match Code Style**: Follow existing formatting and patterns
6. **Test Coverage**: Write comprehensive tests for business logic
7. **Quality Gates**: Run `npm run check:all` after significant changes (on Windows, run `cd src-tauri && cargo test --bin tauri-app` if `cargo test --lib` fails with `0xc0000139`)
8. **No Dev Server**: Ask user to run `npm run tauri dev` and report back
9. **No Unsolicited Commits**: Only commit when explicitly requested
10. **Documentation**: Update relevant `docs/developer/` files for new patterns
11. **Removing Files**: Use `rm -f` (bash) or `Remove-Item -Force` (PowerShell)

**CRITICAL:** Use Tauri v2 docs only. Always use modern Rust formatting: `format!("{variable}")`

## Architecture Patterns (CRITICAL)

### State Management Onion

```text
useState (component) → Zustand (global UI) → TanStack Query (persistent data)
```

### Performance Pattern (CRITICAL)

```typescript
// ✅ GOOD: Selector syntax - only re-renders when specific value changes
const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)

// ❌ BAD: Destructuring causes render cascades (caught by ast-grep)
const { leftSidebarVisible } = useUIStore()

// ✅ GOOD: Use getState() in callbacks for current state
const handleAction = () => {
  const { leftSidebarVisible, setLeftSidebarVisible } = useUIStore.getState()
  setLeftSidebarVisible(!leftSidebarVisible)
}
```

### React 19 & Modularity Conventions

- **React 19 APIs**: Pass `ref` directly as a prop (no `React.forwardRef`) and prefer `use(Context)` over `useContext`
- **Component & Store Decomposition**: Split large views by tab/mode into focused modules (e.g., `dock/`, `sidebar/`, `views/settings/`, `views/panel/`) and split large Zustand stores into slices (`src/core/store/ui/slices/`), keeping single files concise
- **Composition Over Inline Renderers**: Extract reusable components instead of inline `render*` helpers so React Compiler can optimize render boundaries cleanly
- **Shared UI Primitives**: Place domain-agnostic controls (e.g., `SegmentedRadioGroup`) in `src/shared/components/`

### Static Analysis

- **React Compiler**: Handles memoization automatically — no manual `useMemo`/`useCallback` needed
- **ast-grep**: Enforces architecture patterns (e.g., no Zustand destructuring). See `docs/developer/static-analysis.md`
- **Knip / jscpd**: Run `npm run knip` and `npm run jscpd` — keep dead code and duplication at zero (`threshold: 0`)

### Tauri Command Pattern (`tauri-specta`)

```typescript
import { commands } from '@/core/tauri/tauri-bindings'

const result = await commands.loadPreferences()
if (result.status === 'ok') {
  console.log(result.data.theme)
}
```

**Adding commands**: See `docs/developer/tauri-commands.md`

### Internationalization (i18n)

- Translations live in `locales/en.json` and `locales/zh.json` (plugins can register scoped bundles via `app.i18n.add(lng, resources)`)
- Use CSS logical properties (`text-start` instead of `text-left`) for RTL support
- See `docs/developer/i18n-patterns.md`

### Version Baseline

- Tauri v2.x, shadcn/ui v4.x, Tailwind CSS v4.x, React 19.x, Zustand v5.x, Vite v8.x, Vitest v4.x
