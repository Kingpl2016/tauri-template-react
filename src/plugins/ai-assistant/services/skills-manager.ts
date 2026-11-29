import type { PluginApp } from '@app/plugin'
import type { ParsedSkill } from '../types'

const BUILTIN_SKILL_CONTENTS: { dirName: string; rawContent: string }[] = [
  {
    dirName: 'app-controller',
    rawContent: `---
name: app-controller
description: 控制桌面软件布局、浅色/深色主题、画布风格与内置命令。当用户要求切换主题、开关侧边栏、进入专注模式或执行软件操作时使用。
---
# 桌面软件控制指南

1. 在修改布局前，优先调用 \`app_get_state\` 获取当前状态与可用页面。
2. 主题切换、画布风格（floating / flush）、左右侧栏开关、专注模式可通过 \`app_set_ui\` 直接调整。
3. 需要打开偏好设置或触发其他功能命令时，先用 \`app_list_commands\` 检索准确的 \`commandId\`，再调用 \`app_execute_command\`。
4. 若当前安装了第三方微插件，可调用 \`app_list_plugin_services\` 查看其带参数契约的服务并按需调用。`,
  },
  {
    dirName: 'plugin-architect',
    rawContent: `---
name: plugin-architect
description: 基于 Tauri v2 + React 19 微插件架构规范协助编写插件、设计跨插件通讯或解释架构边界。
---
# 微插件开发规范

1. 内置插件位于 \`src/plugins/<feature>/index.tsx\`，通过 \`definePlugin(app => ...)\` 接入，由 Vite 自动扫描分包。
2. 禁止跨插件导入内部实现，禁止从 \`core/\` 反向导入 \`plugins/\` 或 \`app/\`。
3. 如需让新插件自动被 AI 副驾识别控制，在 \`app.services.provide(name, handler, { description, inputSchema })\` 中提供标准 JSON Schema 描述即可。`,
  },
]

function stripQuotes(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

/**
 * Parses standard Agent Skill `SKILL.md` YAML frontmatter + Markdown body.
 */
export function parseSkillMarkdown(
  rawContent: string,
  fallbackName: string
): { name: string; description: string; body: string } {
  const normalized = rawContent.replace(/\r\n/g, '\n')
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized)

  if (!match) {
    return {
      name: fallbackName,
      description: '',
      body: normalized.trim(),
    }
  }

  const frontmatter = match[1] ?? ''
  const body = (match[2] ?? '').trim()
  let name = fallbackName
  let description = ''

  for (const line of frontmatter.split('\n')) {
    const colonIdx = line.indexOf(':')
    if (colonIdx === -1) continue
    const key = line.slice(0, colonIdx).trim().toLowerCase()
    const val = stripQuotes(line.slice(colonIdx + 1))
    if (key === 'name' && val) name = val
    if (key === 'description' && val) description = val
  }

  return { name, description, body }
}

export function serializeSkillMarkdown(
  name: string,
  description: string,
  body: string
): string {
  const safeName = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
  const safeDesc = description.trim().replace(/\r?\n+/g, ' ')
  return `---\nname: ${safeName || 'custom-skill'}\ndescription: ${safeDesc}\n---\n\n${body.trim()}\n`
}

/**
 * Loads built-in starter skills + `<AppRoot>/skills/<name>/SKILL.md` + enabled plugin `skills/<name>/SKILL.md`.
 * Disk user skills override built-in templates with the same directory name.
 */
export async function loadAllSkills(
  app: PluginApp | null,
  disabledSkills: readonly string[]
): Promise<ParsedSkill[]> {
  const disabledSet = new Set(disabledSkills)
  const byDirName = new Map<string, ParsedSkill>()

  for (const item of BUILTIN_SKILL_CONTENTS) {
    const parsed = parseSkillMarkdown(item.rawContent, item.dirName)
    byDirName.set(item.dirName, {
      dirName: item.dirName,
      name: parsed.name,
      description: parsed.description,
      body: parsed.body,
      rawContent: item.rawContent,
      source: 'builtin',
      pluginId: null,
      enabled: !disabledSet.has(item.dirName),
    })
  }

  if (app) {
    try {
      const diskEntries = await app.skills.list()
      for (const entry of diskEntries) {
        const parsed = parseSkillMarkdown(entry.rawContent, entry.dirName)
        const source = entry.source === 'plugin' ? 'plugin' : 'user'
        byDirName.set(entry.dirName, {
          dirName: entry.dirName,
          name: parsed.name,
          description: parsed.description,
          body: parsed.body,
          rawContent: entry.rawContent,
          source,
          pluginId: entry.pluginId,
          dirPath: entry.dirPath,
          enabled: !disabledSet.has(entry.dirName),
        })
      }
    } catch (error) {
      app.logger.warn('Failed to load disk skills', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return Array.from(byDirName.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  )
}

/**
 * Level 1 progressive disclosure: injects only skill names + descriptions into the system prompt.
 */
export function buildSkillsPromptSection(
  skills: readonly ParsedSkill[]
): string {
  const enabled = skills.filter(s => s.enabled)
  if (enabled.length === 0) return ''

  const lines = enabled.map(
    skill =>
      `- \`${skill.name}\`: ${skill.description || '无描述'}${skill.source === 'plugin' && skill.pluginId ? ` (来自插件: ${skill.pluginId})` : ''}`
  )

  return [
    '## 可用 Agent Skills（渐进式披露）',
    '当用户请求匹配以下某项技能描述时，请先调用 `skill_read` 工具读取其完整指令后再执行：',
    ...lines,
  ].join('\n')
}
