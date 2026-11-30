# Scripts 工具脚本说明

本目录包含项目的脚手架、插件构建、Rust/Tauri 封装执行、应用打包与发布辅助脚本，均通过根目录 `package.json` 的 `npm run ...` 调用。

---

## 目录结构

```text
scripts/
├── build.js                 # Tauri 桌面端构建与便携版打包 (npm run tauri:build*)
├── build-plugins.js         # 批量编译外部插件并同步到 .app-local/plugins/ (npm run plugin:build)
├── cargo-exec.js            # Cargo / Tauri / Specta 绑定命令统一封装 (npm run rust:* / tauri:dev)
├── create-plugin.js         # 插件脚手架生成器 (npm run plugin:create)
├── init-template.js         # 模板初始化与项目重命名工具 (npm run init)
├── prepare-release.js       # 版本号更新与发布前准备 (npm run release:prepare)
├── lib/
│   ├── template-helpers.js  # 模板重命名、标识符与壳层预设处理
│   └── utils.js             # CLI 参数解析、子进程执行、zip 归档等公共工具
└── __tests__/
    └── template-helpers.test.js  # 脚本单元测试 (npm run test:scripts)
```

---

## 常用脚本速查

### 1. 插件脚手架：`create-plugin.js`

生成内置插件（`src/plugins/<id>/`）或外部插件（默认 `external-plugins/<id>/`）：

```bash
npm run plugin:create -- <plugin-id> [options]
```

| 参数                | 说明                                                 | 默认值             |
| ------------------- | ---------------------------------------------------- | ------------------ |
| `--type <kind>`     | 插件形态：`builtin` \| `esm` \| `iframe` \| `worker` | `esm`              |
| `--name <title>`    | 插件显示名称                                         | 由 `id` 自动推导   |
| `--slot <slotName>` | `iframe` 插件默认挂载槽位                            | `main-content`     |
| `--dir <path>`      | 外部插件输出父目录                                   | `external-plugins` |
| `--author <name>`   | 作者名                                               | `Plugin Author`    |

### 2. 外部插件编译：`build-plugins.js`

扫描外部插件目录，自动安装缺失依赖并构建输出：

```bash
npm run plugin:build -- [options]
```

| 参数            | 说明                                         | 默认值               |
| --------------- | -------------------------------------------- | -------------------- |
| `--dir <path>`  | 外部插件源码目录                             | `external-plugins`   |
| `--out <path>`  | 编译输出目录                                 | `.app-local/plugins` |
| `--plugin <id>` | 仅构建指定插件目录                           | 全部                 |
| `--no-install`  | 缺少 `node_modules` 时跳过自动 `npm install` | `false`              |
| `--zip`         | 同时生成 `<out>/<id>.zip` 分发包             | `false`              |

### 3. 桌面端构建与便携版打包：`build.js`

封装 Tauri 构建流程，支持安装器打包与便携版（含 `PORTABLE.txt` 与 `plugins/`）组装到 `dist-release/`：

```bash
npm run tauri:build -- [options]
npm run tauri:build:portable -- --with-plugins
```

| 参数                   | 说明                                                         |
| ---------------------- | ------------------------------------------------------------ |
| `--debug`              | Debug 模式构建（默认 Release）                               |
| `--target <triple>`    | 指定 Rust target triple（如 `x86_64-pc-windows-msvc`）       |
| `--bundles <list>`     | 逗号分隔安装包格式（如 `nsis,msi` / `dmg,app` / `appimage`） |
| `--no-bundle`          | 仅编译二进制，不生成安装包                                   |
| `--portable`           | 组装便携版压缩包到 `dist-release/`                           |
| `--with-plugins [dir]` | 打包前编译外部插件（默认 `external-plugins`）                |
| `--skip-check`         | 跳过构建前的 lint/typecheck/clippy 检查                      |
| `--ci`                 | 构建前执行完整 `npm run check:all`                           |
| `--dry-run`            | 仅打印执行步骤，不实际执行                                   |

### 4. Rust / Tauri 命令封装：`cargo-exec.js`

在 `src-tauri/` 下统一执行 `cargo`、`tauri` 与 `tauri-specta` 绑定导出：

```bash
npm run tauri:dev       # 启动 Tauri 开发模式
npm run rust:bindings   # 重新生成 src/core/tauri/bindings.ts
npm run rust:fmt        # cargo fmt
npm run rust:clippy     # cargo clippy -- -D warnings
npm run rust:test       # 运行 Rust 测试（Windows 下自动处理 DLL 路径）
```

### 5. 模板初始化与重命名：`init-template.js`

从模板创建新项目或后续重命名项目标识、Rust crate 名、窗口标题与 GitHub 配置：

```bash
npm run init -- [options]
```

常用参数：`--name`、`--slug`、`--identifier`、`--author`、`--repo`、`--email`、`--profile`、`--app-version`、`--rename-only`、`--gen-key`、`--reset-git`、`--dry-run`、`--yes`。

### 6. 发布准备：`prepare-release.js`

更新版本号并执行发布前检查：

```bash
npm run release:prepare -- v1.0.0
```

---

## 测试

运行脚本单元测试（基于 Node.js 内置 `node:test`）：

```bash
npm run test:scripts
```
