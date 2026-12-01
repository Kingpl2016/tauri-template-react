# 插件界面适配与跨面板通讯指南

本指南说明微插件如何接入新版桌面壳层（`ActivityRail`、`LeftSideBar`、`MainWindowContent` 悬浮画布、`RightSideBar` 检查器），以及如何完成**左侧加按钮 → 右侧切页面 → 跨面板/跨插件/跨沙箱/与 Rust 后端通讯联动**。

---

## 一、壳层扩展点速览

| 区域                                | 推荐 API                                                                                                        | 适用场景                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 最左侧导轨 (`ActivityRail`)         | `app.ui.activity(options)`                                                                                      | 添加全局图标按钮与角标，点击切出专属左栏或打开主/右页面             |
| 左侧边栏 (`LeftSideBar`)            | `app.ui.activity({ sidebarView })` 或 `app.ui.slot('left-sidebar', view)`                                       | 树形列表、操作按钮组、过滤条件面板                                  |
| 主画布 (`MainWindowContent`)        | `app.ui.page('main-content', options)` 或 `app.ui.slot('main-content', view)`                                   | 编辑器、详情工作区、多标签切换页面                                  |
| 右侧检查器 (`RightSideBar`)         | `app.ui.page('right-sidebar', options)` 或 `app.ui.slot('right-sidebar', view)`                                 | 属性检查器、上下文预览页（网格侧栏挤压布局，支持拖拽调宽）          |
| 独立浮动窗口 (`FloatingWindowHost`) | `app.ui.window(options)`                                                                                        | AI 副驾、个性化工坊、复杂设置面板（非模态可拖拽缩放，不遮挡主画布） |
| 标题栏 / 状态栏 / 弹窗              | `app.ui.slot('titlebar-left' \| 'titlebar-right' \| 'statusbar-left' \| 'statusbar-right' \| 'overlays', view)` | 快捷图标按钮、遥测状态文本、全局浮层                                |
| 偏好设置窗格                        | `app.ui.settings(label, view, options)`                                                                         | 在「偏好设置」对话框添加专属配置页                                  |

---

## 二、典型 UI 联动：左侧加按钮 + 右侧切页面

右侧检查器默认折叠（`rightSidebarVisible: false`）。通过 `app.ui.page(...)` 返回的句柄调用 `page.activate()`，会自动展开右侧检查器并切换到目标页面（多个插件注册页面时自动出现顶部 Tab 切换条）：

```tsx
// src/plugins/notes/index.tsx
import { useEffect, useState } from 'react'
import { FileText, NotebookPen, SlidersHorizontal } from 'lucide-react'
import { definePlugin } from '@app/plugin'

export default definePlugin(app => {
  // 1. 注册右侧检查器页面（后挂载也能通过 app.state 拿到最新数据）
  function NoteInspector() {
    const [activeId, setActiveId] = useState(() =>
      app.state.get<string>('selectedId')
    )

    useEffect(() => {
      return app.state.subscribe<string>('selectedId', setActiveId)
    }, [])

    return (
      <div className="space-y-3 p-3 text-xs">
        <div className="font-semibold text-foreground">笔记属性检查器</div>
        <div className="rounded-lg border border-border/70 bg-background/60 p-2.5">
          当前选中：{activeId ?? '暂无'}
        </div>
        <button
          type="button"
          onClick={() => app.events.emit('notes:refresh', { id: activeId })}
          className="w-full rounded-lg bg-brand px-2.5 py-1.5 font-medium text-brand-foreground"
        >
          通知主画布刷新
        </button>
      </div>
    )
  }

  const inspectorPage = app.ui.page('right-sidebar', {
    id: 'note-inspector',
    title: '笔记属性',
    icon: SlidersHorizontal,
    view: NoteInspector,
  })

  // 2. 注册主画布页面
  const mainPage = app.ui.page('main-content', {
    id: 'note-editor',
    title: '笔记编辑器',
    icon: FileText,
    view: () => <div className="h-full p-6 text-sm">主画布内容区</div>,
  })

  // 3. 在最左侧 ActivityRail 添加图标按钮，并绑定专属左侧按钮栏
  app.ui.activity({
    id: 'notes',
    label: '笔记',
    icon: NotebookPen,
    badge: 3,
    sidebarView: () => (
      <div className="space-y-2 p-3">
        <button
          type="button"
          onClick={() => {
            app.state.set('selectedId', 'note-001')
            mainPage.activate()
            inspectorPage.activate() // 自动展开右侧检查器并切页
          }}
          className="w-full rounded-lg bg-brand-soft px-2.5 py-1.5 text-start text-xs font-medium text-brand"
        >
          打开笔记 #001（联动右栏）
        </button>
        <button
          type="button"
          onClick={() => app.ui.layout.closeRightSidebar()}
          className="w-full rounded-lg border border-border/70 px-2.5 py-1.5 text-start text-xs text-muted-foreground"
        >
          收起右侧检查器
        </button>
      </div>
    ),
  })
})
```

---

## 三、四层通讯与联动方案

### 1. 共享状态通道 `app.state`（解决左右联动与“后挂载丢消息”）

- **特点**：带最新值快照的响应式通道；`subscribe(key, cb)` 默认 `immediate: true`，右侧检查器后打开时也能立刻拿到左侧之前写入的状态。
- **默认隔离**：`app.state.get/set/subscribe` 自动以 `<pluginId>:` 为前缀隔离，同插件左/中/右面板直接互通。
- **跨插件共享**：显式调用 `app.state.sharedGet / sharedSet / sharedSubscribe` 进行跨插件状态协同。

### 2. 双向事件总线 `app.events`（瞬时广播）

- 适合通知型事件：`app.events.emit('notes:saved', payload)` 与 `app.events.on('notes:saved', handler)`。
- `on` 返回 `Disposer`，且插件卸载时会自动全部清理。

### 3. 点对点异步服务 `app.services`（Request / Response）

当插件 A 需要调用插件 B 的能力并 `await` 返回值时使用：

```ts
// 插件 B 提供服务
app.services.provide<{ text: string }, string>(
  'markdown:toHtml',
  ({ text }) => {
    return `<p>${text}</p>`
  }
)

// 插件 A 调用服务
const html = await app.services.call<{ text: string }, string>(
  'markdown:toHtml',
  { text: 'Hello' }
)
```

### 4. 与 Rust 后端及沙箱插件通讯

- **接收 Rust 事件**：`app.events.onTauri<MyPayload>('backend://sync-done', payload => ...)`
- **持久化存储**：`await app.storage.get/set/remove(...)`（自动写入 `data/plugins/<pluginId>.json`）
- **外部 `index.html` 沙箱插件**：宿主机自动注入 `window.AppPlugin` 与壳层 CSS 变量（`--shell`、`--canvas`、`--brand`、`--background`、`--foreground` 等），可直接调用：
  - `window.AppPlugin.events.on(name, cb)` / `emit(name, payload)`
  - `window.AppPlugin.state.get/set/subscribe` 与 `sharedGet/sharedSet/sharedSubscribe`
  - `window.AppPlugin.services.call(name, args)`
  - `window.AppPlugin.ui.openRightSidebar()` / `closeRightSidebar()` / `openLeftSidebar()` / `setFocusMode(bool)`

---

## 四、接入内置 AI 副驾与新插件自动识别

内置 `ai-assistant` 插件驻留在 `right-sidebar`，并会自动发现新插件的能力：

1. **零配置发现**：通过 `app.commands.add(...)` 与 `app.ui.page(...)` 注册的命令与页面会被 AI 实时枚举和执行。
2. **参数化原生 Tool 映射**：在 `app.services.provide` 传入标准 JSON Schema 元数据，即可自动被 AI 识别为带强类型参数的服务工具：
   ```ts
   app.services.provide(
     'notes:create',
     async ({ title }: { title: string }) => ({ id: title }),
     {
       description: '创建一篇新笔记',
       inputSchema: {
         type: 'object',
         properties: { title: { type: 'string' } },
         required: ['title'],
       },
       requiresConfirmation: true,
     }
   )
   ```
3. **唤起 AI 副驾与共享上下文**：
   - 发布上下文胶囊：`app.state.sharedSet('ai:context', { id: 'doc-1', pluginId: 'notes', title: 'README.md', content })`
   - 主动发起提问：`await app.services.call('ai:askWithContext', { prompt: '总结当前文档' })`
4. **目录规范**：AI 配置持久化在 `<AppRoot>/config/ai.json`，全局技能位于 `<AppRoot>/skills/<name>/SKILL.md`（外部插件自带的 `plugins/<id>/skills/*/SKILL.md` 也会自动扫描加载）。
