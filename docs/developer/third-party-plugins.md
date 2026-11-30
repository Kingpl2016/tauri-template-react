# 第三方插件库编写指南

本指南说明如何在**独立项目 / 第三方仓库**中使用 React、Vue、ECharts、Monaco 等第三方 npm 库开发插件，并将其编译打包接入宿主应用。

---

## 一、4 种插件形态对比与选型

| 形态                                         | 适用场景                                       | 第三方 npm 库写法                                                                       | 样式与隔离                                            | 能力范围                                                                     |
| -------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Built-in (`src/plugins/<id>/`)**           | 随主程序一起发布的官方内置功能                 | 直接 `import` 主仓依赖与 `@/components/ui/*`                                            | 共享宿主 React 与 Tailwind                            | 完整 `PluginApp`                                                             |
| **External ESM (`entry: "index.js"`)**       | 第三方库写插件且需融入主窗口多槽位/导轨/检查器 | Vite Library 模式打包为 ESM，**通过挂载函数 `({ container, theme }) => disposer` 渲染** | 共享宿主 DOM，CSS 需内联进 JS                         | 完整 `PluginApp`（除无 `LucideIcon` 实例）                                   |
| **External Iframe (`entry: "index.html"`)**  | 复杂第三方 Web 应用、需强样式/依赖完全隔离     | Vite 普通 App 构建，**必须设 `base: './'`**                                             | 完全隔离在 `<iframe sandbox>`，自动注入宿主 CSS Token | `window.AppPlugin`（存储、事件、状态、服务调用、Toast、日志、命令查询/执行） |
| **External Worker (`entry: "*.worker.js"`)** | 纯后台定时同步、重计算、协议轮询               | Vite Library 模式打包为单文件 Worker ESM                                                | 无 DOM                                                | `createWorkerBridge()` RPC                                                   |

---

## 二、快速生成与本地热调试

使用脚手架一键生成可编译的插件项目（默认生成到 `external-plugins/<id>/`，也可通过 `--dir` 指定任意独立仓库目录）：

```bash
# 1. 生成支持 React 19 / 第三方 npm 库的外部 ESM 插件
npm run plugin:create -- my-chart --type esm

# 或生成强隔离的 Iframe 插件
npm run plugin:create -- my-dashboard --type iframe

# 或生成内置插件 (src/plugins/my-feature/)
npm run plugin:create -- my-feature --type builtin

# 2. 进入插件目录安装依赖并编译
cd external-plugins/my-chart
npm install

# 3. 回到宿主根目录一键编译并同步到 .app-local/plugins/
npm run plugin:build

# 4. 启动桌面端开发模式，在「设置 -> 插件」中点击刷新或重载即可生效
npm run tauri:dev
```

打包分发独立插件压缩包：

```bash
npm run plugin:build -- --out dist-plugins --zip
```

若要随主程序一起打包进便携版发布包：

```bash
npm run build:portable -- --with-plugins
```

---

## 三、编写第三方库插件的核心注意事项（避坑清单）

### 1. 接入 `@app/plugin-sdk` 类型包

外部独立仓库不能引用宿主内部的 `@/core/plugin-api`，请引入零内部依赖的 `packages/plugin-sdk`（`@app/plugin-sdk`）：

```json
{
  "dependencies": {
    "@app/plugin-sdk": "file:../../packages/plugin-sdk"
  }
}
```

### 2. ESM 插件必须用「挂载函数」，不要直接传 React 函数组件

宿主运行时对 `runtime === 'esm'` 的视图默认按 `PluginMountFn` 处理（传入 `{ container, theme }`）。当插件自带 React 或接入 ECharts / Vue / Three.js 时，统一在挂载函数里接管 `container` 并返回卸载清理函数：

```tsx
import { createRoot } from 'react-dom/client'
import { createMountedView, defineExternalPlugin } from '@app/plugin-sdk'
import { MyChartApp } from './MyChartApp'

export default defineExternalPlugin({
  setup(app) {
    const page = app.ui.page('main-content', {
      id: 'chart',
      title: '数据分析',
      view: createMountedView(({ container, theme }) => {
        const root = createRoot(container)
        root.render(<MyChartApp app={app} theme={theme} />)
        return () => root.unmount()
      }),
    })
    return () => page.dispose()
  },
})
```

### 3. ESM 插件的 CSS 必须内联进 JS

宿主只通过 `import('plugin://localhost/<id>/index.js')`（Windows 为 `http://plugin.localhost/<id>/index.js`）加载入口脚本，不会自动加载旁路 `style.css`。脚手架生成的 `vite.config.ts` 已内置 CSS 内联插件，也可使用 SDK 提供的 `injectPluginStyles(id, cssText)` 手动注入与卸载样式。

### 4. Iframe 插件 Vite 必须配置 `base: './'`

插件协议的 URL 结构包含 `<plugin-id>` 路径前缀（`http://plugin.localhost/<id>/index.html`）。若不设置 `base: './'`，默认 `/assets/...` 会丢失 `<id>` 前缀导致 400 错误。

### 5. Iframe 与 Worker 沙箱能力边界与 CSP

- **Iframe 沙箱**：宿主在 `<head>` 自动注入 `/__app/bridge.js`，通过 `getAppPluginBridge()` 访问 `toast`、`storage`、`events`、`state`、`services.call`、`commands.list/execute`、`logger`、`ui` 侧栏控制与 `i18n`。
- **网络请求 (CSP)**：`src-tauri/tauri.conf.json` 默认限制 `connect-src` 为本地协议。如果第三方插件需要请求公网 HTTPS API，推荐由宿主/Rust 注册 `app.services.provide(...)` 代理请求，或按需在宿主 `tauri.conf.json` 中放开目标域名。
