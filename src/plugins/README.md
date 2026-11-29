# Plugins Directory (`src/plugins/`)

`src/plugins/` 存放编译进主包的**内置插件**；外部热拔插插件则直接放到软件同级目录的 `plugins/` 下（开发模式为 `.app-local/plugins/`）。

## 内置插件零配置自动发现

任何 `src/plugins/<plugin-name>/index.ts`（或 `index.tsx`）都会被 `src/plugins/index.ts` 自动扫描并按需分包加载，无需手动注册：

```tsx
// src/plugins/my-feature/index.tsx
import { definePlugin } from '@app/plugin'

export default definePlugin(app => {
  app.commands.add(
    'my-feature:hello',
    'Hello Feature',
    () => app.toast('Hello!'),
    { shortcut: 'mod+shift+h' }
  )

  app.ui.slot('main-content', () => <div className="p-4">My Feature View</div>)
})
```

可选在同目录放置 `manifest.json` 声明名称、版本、权限或懒加载规则（`lazy.onCommand` / `lazy.onSlot`）。

## 外部可拔插插件（零构建直跑）

将插件文件夹放入软件同级目录 `plugins/<plugin-id>/`，只需 2 个文件即可生效：

1. `manifest.json`（仅需 4 个字段）：
   ```json
   {
     "id": "hello-world",
     "name": "Hello World",
     "version": "1.0.0",
     "entry": "index.js"
   }
   ```
2. `index.js`（无需引入 React 或构建工具）：
   ```js
   export default {
     setup(app) {
       app.commands.add('hello:ping', '打个招呼', () => {
         app.toast('Hello from external plugin!')
       })

       app.ui.slot('right-sidebar', ({ container }) => {
         container.innerHTML = '<div style="padding:12px;">外部插件已加载</div>'
         return () => {
           container.innerHTML = ''
         }
       })
     },
   }
   ```

若 `entry` 指向 `index.html`，运行时会自动以**沙箱 `<iframe>`** 加载并注入 `window.AppPlugin` 与深浅色主题变量；若为 `*.worker.js`，则自动运行在独立 Web Worker。

## 新壳层界面适配与通讯联动

- 左侧 `ActivityRail` 加按钮：`app.ui.activity({ id, label, icon, sidebarView, mainView, inspectorView })`
- 主画布 / 右侧检查器切页：`const page = app.ui.page('right-sidebar', { title, view })`，点击按钮调用 `page.activate()` 自动展开右侧栏并切页
- 左右联动状态同步：`app.state.set/subscribe`（粘性快照，后挂载不丢上下文）、`app.events.on/emit`、`app.services.provide/call`
- 详见开发者文档：[docs/developer/plugin-ui-adaptation.md](../../docs/developer/plugin-ui-adaptation.md)

## 依赖边界

- **允许**：`@app/plugin`、`@/components/ui/*`、`@/shared/*`、外部 npm 包。
- **禁止**：跨插件直接导入内部实现（`@/plugins/other/...`）或直接耦合 `@/app/*`。
