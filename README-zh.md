# Tauri React 桌面应用模板

<p align="center">
  <img src="public/Icon.svg" width="96" height="96" alt="Orbit Flux 品牌图标" />
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  基于 <strong>Tauri v2</strong>、<strong>React 19</strong>、<strong>TypeScript</strong> 构建的生产级跨平台桌面工作台模板，内置<strong>双轨微插件架构</strong>（编译期内置插件 <code>@app/plugin</code> + 运行时热插拔外部插件 <code>plugin://</code>）。
</p>

![工作台深色总览与状态栏右键菜单](docs/assets/workbench-overview.png)

|           三栏「个性化设置工坊」与「AI 助手」双浮动窗口            |        「流体星轨 Orbit Flux」三阶段启动动画         |
| :----------------------------------------------------------------: | :--------------------------------------------------: |
| ![个性化与 AI 双浮动窗口](docs/assets/floating-studio-copilot.png) | ![三阶段启动仪式页](docs/assets/splash-ceremony.png) |

|            浅色主题与全局命令面板（`Ctrl/Cmd+K`）            |                状态栏与插件可扩展右键菜单                 |
| :----------------------------------------------------------: | :-------------------------------------------------------: |
| ![浅色主题与命令面板](docs/assets/light-command-palette.png) | ![工作台与状态栏菜单](docs/assets/workbench-overview.png) |

## 为什么选择本模板？

- **双轨微插件架构** — 同时支持编译期自动发现与代码分割的内置插件（`src/plugins/*`），以及免构建原生 ESM、沙箱 `<iframe>` 或 Web Worker 隔离运行的外部插件（`plugins/*`）。
- **非模态多浮动窗口与可停靠工作台** — 内置非模态浮动窗口宿主（`app.ui.window`，支持自由拖拽、8 方向边缘缩放、双击最大化、点击置顶与位置记忆）、可拖拽调宽的左右网格侧栏、Keep-Alive 多标签停靠容器，以及跟随主题包的右键菜单系统（`app.ui.showContextMenu` / `app.ui.statusBarMenu`）。
- **内置三栏个性化工坊与 AI 副驾** — 开箱自带多模型流式 **AI 助手**（支持 `<think>` 深度思考折叠、本地 `SKILL.md` 技能、HTTP/SSE MCP 工具挂载、跨插件 JSON-Schema 服务自发现）与三栏**个性化设置工坊**（13 套明暗双模主题包、内置极光渐变/自定义压缩壁纸、毛玻璃模糊、原生 WebView 界面缩放、字距连字与动效速度调节）。
- **双阶段仪式感启动与智能主屏居中** — 透明无边框圆角启动卡片（`1.65s` 三阶段双星轨动画）无缝衔接主窗口 `350ms` 骨骼错峰揭幕；首次安装严格在系统**默认主显示器可用工作区**正中央打开，后续启动自动记忆拖拽位置并具备副屏拔除越界自动拉回保护。
- **便携优先目录体系（Portable-First）** — 当可执行文件目录可写时，`plugins/`、`skills/`、`config/`、`data/`、`logs/` 自动就近存放在程序旁；安装在只读目录（如 `Program Files`）时无缝回退至系统 `app_data_dir()`。
- **端到端类型安全与严苛质量门禁** — 通过 `tauri-specta` 自动生成 Rust ↔ TypeScript 强类型命令绑定，内置 ESLint、Prettier、React Compiler、`ast-grep`、`knip`、`jscpd`（`0%` 重复率门禁）、`clippy` 与 Vitest 全套检查。

## 技术栈

| 层级     | 技术选型                                                                            |
| :------- | :---------------------------------------------------------------------------------- |
| 前端核心 | React 19（启用 React Compiler 自动记忆化）、TypeScript、Vite 8                      |
| 界面组件 | shadcn/ui v4、Tailwind CSS v4、Lucide React                                         |
| 状态管理 | Zustand v5（切片化 UI Store）、TanStack Query v5                                    |
| AI 能力  | Vercel AI SDK（`@ai-sdk/*`）、MCP Client、Shiki 双主题代码高亮                      |
| 桌面后端 | Tauri v2、Rust、`tauri-specta`                                                      |
| 质量门禁 | Vitest v4、Testing Library、ESLint、Prettier、`ast-grep`、`knip`、`jscpd`、`clippy` |

## 核心特性

- **微插件运行时（`@app/plugin` + `plugin-runtime`）**
  - 内置插件放于 `src/plugins/<name>/index.{ts,tsx}` 即可自动发现与按需懒加载
  - 外部插件放于 `<AppRoot>/plugins/<id>/`，由自定义协议 `plugin://` 安全加载
  - 丰富的 UI 扩展点：非模态浮动窗口（`app.ui.window`）、主画布/侧栏/底栏页面（`app.ui.page`）、插槽注入（`app.ui.slot`）、导航导轨与多级树形菜单
  - 主题化右键菜单：插件既可通过 `app.ui.statusBarMenu(...)` 向状态栏右键菜单注入快捷开关，也可通过 `app.ui.showContextMenu(...)` 在任意自定义视图弹出右键菜单；状态栏插件小部件支持按个勾选显隐
  - 跨插件通讯：响应式共享状态通道（`app.state`）、事件总线（`app.events`）与带 JSON Schema 的异步服务注册表（`app.services`）
  - 故障隔离：独立 `ErrorBoundary` + 连续 3 次崩溃熔断器，单插件原子化 KV 存储（`data/plugins/<id>.json`，上限 5 MB）
- **全局命令面板**（`Ctrl+K` / `Cmd+K`） — 实时检索并执行内核与所有插件注册的命令及快捷键
- **国际化与原生菜单** — 内置中英双语（`locales/en.json`、`locales/zh.json`）及插件级独立命名空间翻译，采用逻辑 CSS 属性天然兼容 RTL 布局
- **便携配置与崩溃恢复** — 原子写入 `<AppRoot>/config/` 与 `<AppRoot>/data/recovery/`，防止断电损坏配置文件

## 目录结构

```text
src/
├── app/                   # 应用启动引导、全局 Provider、工作台壳层（floating-window/, dock/, sidebar/, titlebar/）
├── core/
│   ├── plugin-api/        # 插件公开 SDK 类型契约 (@app/plugin)
│   ├── plugin-runtime/    # 插件生命周期、加载器、桥接上下文、plugin-store、熔断边界与沙箱 RPC
│   ├── commands/          # 响应式命令注册表与内置命令
│   ├── command-palette/   # Ctrl/Cmd+K 命令面板
│   ├── preferences/       # 偏好设置弹窗与内置面板（通用、外观、插件管理、高级、关于）
│   ├── store/             # 切片化 Zustand UI Store（布局、停靠栏、浮动窗口、右键菜单、外观、模态框）
│   ├── i18n/              # i18next 初始化与插件多语言解析
│   └── tauri/             # tauri-specta 绑定、结构化日志、原生菜单、通知与紧急恢复
├── plugins/               # 自动发现的内置微插件
│   ├── ai-assistant/      # AI 副驾与 AI 设置双浮动窗口、Skills 管理、MCP 客户端与应用控制工具
│   └── personalization/   # 三栏个性化设置工坊（13 套主题包、壁纸压缩、毛玻璃、原生缩放、动效）
├── shared/                # 领域无关公共组件（SidebarNav、SegmentedRadioGroup、AppBrandIcon）与 Hooks
└── components/ui/         # shadcn/ui 基础原语（适配 React 19 ref 直传与 use()）

src-tauri/src/
├── commands/              # Tauri 后端命令（偏好设置、通知、恢复、插件管理、启动握手、工作区配置）
├── plugins/               # 外部插件清单校验、注册表、隔离存储、plugin:// 协议与沙箱桥接脚本
├── utils/                 # AppPaths 便携目录解析、主屏精确居中与多屏越界恢复、原子文件写入
└── setup.rs               # 插件注册、启动仪式看门狗与平台窗口生命周期钩子
```

## 快速开始

```bash
# 环境要求：Node.js 20+、Rust (stable)
# 各操作系统依赖参见：https://tauri.app/start/prerequisites/

npm install
npm run tauri dev
```

使用内置交互脚本一键修改项目名称、包标识符（Identifier）与默认壳层布局预设：

```bash
npm run init
```

开发模式下，运行期目录（`plugins/`、`skills/`、`config/`、`data/`、`logs/`）会自动生成在仓库根目录下的 `.app-local/` 中（已加入 `.gitignore`）。

## 常用脚本命令

```bash
npm run dev            # 仅启动前端 Vite 开发服务器
npm run tauri dev      # 启动完整 Tauri 桌面应用（含双阶段启动动画）
npm run plugin:create  # 交互式脚手架创建内置或外部微插件
npm run test:run       # 运行前端单元与组件测试 (Vitest)
npm run knip           # 检查未使用文件、导出与依赖
npm run jscpd          # 检查代码重复率（强制 0% 阈值）
npm run check:all      # 运行全量质量门禁（TS、ESLint、ast-grep、Prettier、Rust Clippy 与全部测试）
```

> Windows 提示：若直接运行 `cargo test --lib` 因测试可执行文件缺少 Win32 清单触发 `0xc0000139`，请使用 `npm run rust:test`（已内置环境变量包装）或执行 `cd src-tauri && cargo test --bin tauri-app`。

## 文档导航

- **[开发者文档总览](docs/developer/README.md)** — 架构分层指南、状态管理洋葱模型、静态分析与 Tauri 命令开发规范
- **[微插件架构详解](docs/developer/plugin-architecture.md)** — 内置插件与外部 `plugin://` 插件开发全流程
- **[插件界面适配与通讯指南](docs/developer/plugin-ui-adaptation.md)** — 浮动窗口、停靠面板、右键菜单及跨插件服务调用示例
- **[模板使用与发布清单](docs/USING_THIS_TEMPLATE.md)** — 项目初始化与多平台打包发布检查项
- **[用户手册模板](docs/userguide/userguide.md)** — 面向最终用户的软件说明模板

## 开源协议

[MIT](LICENSE.md)
