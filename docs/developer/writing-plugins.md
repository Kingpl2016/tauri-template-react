# 如何编写插件（Plugin Authoring Guide）

本指南面向插件开发者，提供从**选型、脚手架生成、核心 API 实战、权限与生命周期配置**到**本地调试、测试与打包分发**的完整流程。

> 相关深入文档：
>
> - 架构与目录布局：[plugin-architecture.md](./plugin-architecture.md)
> - 壳层 UI 联动与跨面板通讯：[plugin-ui-adaptation.md](./plugin-ui-adaptation.md)
> - 第三方 npm 库 / Iframe / Worker 插件：[third-party-plugins.md](./third-party-plugins.md)

---

## 一、插件形态选型

根据插件是否随主程序发布、是否依赖第三方 npm 包以及所需隔离级别选择对应形态：

| 形态                       | 存放位置                                    | 适用场景                                                  | 入口形式                       | 技术栈与隔离                                                      |
| -------------------------- | ------------------------------------------- | --------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| **Built-in（内置插件）**   | `src/plugins/<id>/`                         | 随主程序一起分发的官方/核心功能                           | `index.ts` / `index.tsx`       | 共享宿主 React 19、Tailwind、`@/components/ui/*` 与 `@app/plugin` |
| **External Zero-Build JS** | `<AppRoot>/plugins/<id>/`                   | 轻量工具，无需打包工具与前端框架                          | `manifest.json` + `index.js`   | 原生 DOM 挂载函数 `({ container, theme }) => disposer`            |
| **External ESM**           | 独立目录 / 仓库构建后输出至 `plugins/<id>/` | 使用 React / Vue / ECharts 等第三方库且需融入主窗口多槽位 | Vite Library 打包为 `index.js` | 挂载函数渲染，CSS 需内联进 JS，使用 `@app/plugin-sdk`             |
| **External Iframe**        | `<AppRoot>/plugins/<id>/`                   | 完整第三方 Web 应用、需要强样式/依赖隔离                  | `index.html`                   | `<iframe sandbox>` 隔离，通过 `window.AppPlugin` 通讯             |
| **External Worker**        | `<AppRoot>/plugins/<id>/`                   | 后台定时同步、协议轮询、重计算                            | `*.worker.js`                  | 无 DOM，独立 Web Worker，通过 `createWorkerBridge()` 通讯         |

> 开发模式下 `<AppRoot>` 为仓库根目录的 `.app-local/`（已 gitignore）；发布模式下为可执行文件同级目录（只读安装目录自动回退到系统 `app_data_dir()`）。

---

## 二、快速开始：创建第一个插件

### 方式 A：使用脚手架（推荐）

```bash
# 1. 内置插件（生成到 src/plugins/<id>/）
npm run plugin:create -- my-notes --type builtin

# 2. 外部 ESM 插件（默认生成到 external-plugins/<id>/，可用 --dir 指定外部目录）
npm run plugin:create -- my-chart --type esm

# 3. 外部 Iframe / Worker 插件
npm run plugin:create -- my-dashboard --type iframe --slot main-content
npm run plugin:create -- my-sync --type worker
```

常用参数：`--name <显示名称>`、`--author <作者>`、`--slot <默认槽位>`、`--dir <目标父目录>`。

### 方式 B：手写最小内置插件

`src/plugins/index.ts` 会自动扫描 `src/plugins/*/index.{ts,tsx}` 并按需分包，无需手动注册：

```tsx
// src/plugins/my-notes/index.tsx
import { definePlugin } from '@app/plugin'
import { NotebookPen } from 'lucide-react'

export default definePlugin(app => {
  // 1. 注册命令（自动进入 Cmd+K 命令面板）
  app.commands.add(
    'my-notes:hello',
    '打开随手记',
    () => app.toast('随手记已就绪', 'success'),
    { shortcut: 'mod+shift+n', icon: NotebookPen }
  )

  // 2. 注册主画布页面
  const mainPage = app.ui.page('main-content', {
    id: 'editor',
    title: '随手记',
    icon: NotebookPen,
    view: () => <div className="p-4 text-sm">Hello Plugin</div>,
  })

  // 3. 在最左侧导轨添加入口按钮
  app.ui.activity({
    id: 'notes-rail',
    label: '随手记',
    icon: NotebookPen,
    onClick: () => mainPage.activate(),
  })
})
```

### 方式 C：手写零构建外部 JS 插件

直接放入 `.app-local/plugins/quick-note/`（生产环境为 `<AppRoot>/plugins/quick-note/`），只需 2 个文件：

```json
// manifest.json
{
  "id": "quick-note",
  "name": "Quick Note",
  "version": "1.0.0",
  "entry": "index.js",
  "permissions": ["storage:local", "ui:slots"]
}
```

```js
// index.js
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

> 使用第三方 npm 库开发外部插件时，请引入 `@app/plugin-sdk`（`packages/plugin-sdk`），切勿直接引用宿主 `@/core/plugin-api`。详见 [third-party-plugins.md](./third-party-plugins.md)。

---

## 三、核心 API 速查

### 1. UI 扩展点 (`app.ui`)

| API                                  | 作用                           | 说明                                                                                                                 |
| ------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `app.ui.activity(options)`           | 左侧导轨 (`ActivityRail`) 图标 | 支持绑定 `sidebarView`、`mainView`、`inspectorView` 或 `onClick`                                                     |
| `app.ui.page(target, options)`       | 可切换/多标签页面              | `target` 为 `'main-content' \| 'right-sidebar' \| 'bottom-panel'`，返回 `{ key, activate, dispose }`                 |
| `app.ui.window(options)`             | 非模态浮动窗口                 | 可拖动、8 向缩放、最大化、多窗口共存并自动记忆几何尺寸，返回 `{ key, open, close, toggle, isOpen, dispose }`         |
| `app.ui.statusBarMenu(options)`      | 状态栏右键菜单扩展             | 向底部状态栏右键菜单注入快捷动作或可勾选状态项，插件卸载自动清理                                                     |
| `app.ui.showContextMenu(items, pos)` | 弹出主题化右键菜单             | 在插件任意视图、浮动窗口或状态栏小部件上弹出跟随主题包与毛玻璃的右键菜单                                             |
| `app.ui.menu(options)`               | 左侧树形菜单项                 | 支持 `group`、`parentId` 多级嵌套与 `mainView` / `inspectorView` 联动                                                |
| `app.ui.slot(name, view, opts)`      | 注入任意插槽                   | 支持 `titlebar-left/right`、`left/right-sidebar`、`bottom-panel`、`main-content`、`statusbar-left/right`、`overlays` |
| `app.ui.settings(label, view, opts)` | 偏好设置窗格                   | 在「设置」对话框注册独立 Tab                                                                                         |
| `app.ui.layout`                      | 布局控制器                     | `openRightSidebar()`、`closeRightSidebar()`、`toggleBottomPanel()`、`setFocusMode(bool)`、`setTheme(...)` 等         |

### 2. 命令与快捷键 (`app.commands`)

- `app.commands.add(id, label, run, options)`：注册命令并自动接入 `Cmd+K` 命令面板。
- 快捷键统一使用 `mod+...`（macOS 自动映射为 `Cmd`，Windows/Linux 映射为 `Ctrl`），例如 `'mod+shift+n'`。
- 支持 `isAvailable(ctx)` 动态控制命令可见性。

### 3. 持久化存储与配置 (`app.storage` / `app.config`)

- `await app.storage.get(key, defaultValue)` / `set(key, value)` / `remove(key)`：按插件 ID 隔离存储到 `data/plugins/<id>.json`，采用原子写入，单插件上限 **5 MB**。
- `await app.config.get(name, defaultValue)` / `set(name, value)` / `openDir()`：读写插件配置目录。

### 4. 状态、事件与跨插件服务

- **粘性状态通道 (`app.state`)**：
  - `get/set/subscribe` 默认以 `<pluginId>:` 隔离，适合同插件左/中/右面板联动（`subscribe` 默认 `immediate: true`，后挂载视图不会丢状态）。
  - `sharedGet/sharedSet/sharedSubscribe` 用于跨插件共享状态（如标准选中态 `'workspace:selection'`、AI 上下文 `'ai:context'`）。
- **事件总线 (`app.events`)**：`emit(name, payload)`、`on(name, handler)`、`onTauri(eventName, handler)`（监听 Rust 后端事件）。
- **异步 RPC 服务 (`app.services`)**：`provide(name, handler, { description, inputSchema, requiresConfirmation })` 与 `await call(name, args)`。提供标准 JSON Schema 后，内置 `ai-assistant` 会自动将其识别为可调用工具。

### 5. 国际化、通知与日志

- **i18n (`app.i18n`)**：`app.i18n.add('zh', resources)` / `app.i18n.addResources({ en, zh })`，也可在 `manifest.json` 中配置 `nameI18n` 与 `descriptionI18n`。
- **通知与日志**：`app.toast(msg, 'success' | 'error' | 'info')`、`app.logger.info(msg, meta)`。

---

## 四、`manifest.json`、权限与生命周期

### 1. 字段与 ID 规范

- `id` 必须匹配 `^[a-z0-9][a-z0-9_-]{0,63}$`（小写字母、数字、`-`、`_`，最长 64 字符）。
- 必填字段：`id`、`name`、`version`（外部插件还需 `entry`）。

### 2. 懒加载 (`lazy`)

减少启动耗时，可在 `manifest.json` 中声明按需激活：

```json
{
  "lazy": {
    "onCommand": ["my-notes:hello"],
    "onSlot": ["right-sidebar"]
  }
}
```

### 3. 权限声明 (`permissions`)

外部插件建议显式声明所需权限：

`storage:local` | `commands:register` | `commands:execute` | `notifications:send` | `events:emit` | `events:listen` | `ui:slots` | `ui:settings` | `services:provide` | `services:call`

### 4. 资源清理与故障隔离

- `setup(app)` 返回的 `Disposer` 或 `ui.*` / `commands.add` / `events.on` / `state.subscribe` 返回的句柄会在插件卸载时自动清理；外部 DOM 挂载函数也应返回清理函数卸载事件监听或组件树。
- 每个插件槽位与设置面板均由 `PluginBoundary`（ErrorBoundary + Suspense）包裹，连续崩溃 **3 次** 会触发熔断保护，防止拖垮主窗口。

---

## 五、常见规范与避坑清单

```typescript
// ❌ BAD: 外部 ESM 插件直接传 React 函数组件
app.ui.page('main-content', { title: 'Chart', view: MyReactComponent })

// ✅ GOOD: 外部 ESM 插件必须使用挂载函数接管 container
app.ui.page('main-content', {
  title: 'Chart',
  view: createMountedView(({ container, theme }) => {
    const root = createRoot(container)
    root.render(<MyReactComponent theme={theme} />)
    return () => root.unmount()
  }),
})
```

```typescript
// ❌ BAD: 跨插件直接导入内部文件
import { usePersonalizationStore } from '@/plugins/personalization/store'

// ✅ GOOD: 通过事件、共享状态或服务接口通讯
const theme = app.state.sharedGet('workspace:selection')
await app.services.call('target:action', { id: '123' })
```

其他关键注意事项：

- **依赖边界**：内置插件只能导入 `@app/plugin`、`@/components/ui/*`、`@/shared/*` 与外部 npm 包，严禁导入 `@/app/*` 或其他插件内部文件。
- **Zustand 选择器**：内置插件若使用 Zustand，必须使用选择器语法 `useStore(s => s.field)`，禁止解构 `const { field } = useStore()`（会被 `ast-grep` 拦截）。
- **逻辑 CSS 属性**：使用 `text-start` / `ms-2` 等逻辑属性以兼容 RTL（参见 [i18n-patterns.md](./i18n-patterns.md)）。
- **Iframe 路径**：Vite 构建 Iframe 插件必须设置 `base: './'`，否则静态资源会丢失 `<plugin-id>` 前缀。

---

## 六、调试、测试与打包发布

### 1. 本地调试

```bash
# 编译外部插件并同步到 .app-local/plugins/
npm run plugin:build

# 启动桌面端开发模式（修改外部插件重新 build 后，在「设置 -> 插件」中点击刷新/重载）
npm run tauri:dev
```

### 2. 单元测试与质量门禁

内置插件建议在 `src/plugins/<id>/__tests__/` 下编写 Vitest 测试（可参考 `src/plugins/personalization/__tests__/personalization.test.tsx`）。提交前运行全量检查：

```bash
npm run check:all
```

### 3. 打包与分发

```bash
# 打包外部插件为独立 zip 分发包（输出到 dist-plugins/）
npm run plugin:build -- --out dist-plugins --zip

# 构建便携版主程序并随包内置外部插件
npm run tauri:build:portable -- --with-plugins
```
