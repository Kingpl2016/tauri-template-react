import { LRUCache } from 'lru-cache'
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

type LanguageLoader = () => Promise<{ default: unknown }>

const LANG_ALIASES: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  pwsh: 'powershell',
  ps1: 'powershell',
  rs: 'rust',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
  docker: 'dockerfile',
  'c++': 'cpp',
  cs: 'csharp',
}

const LANG_LOADERS: Record<string, LanguageLoader> = {
  typescript: () => import('shiki/langs/typescript.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  powershell: () => import('shiki/langs/powershell.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  scss: () => import('shiki/langs/scss.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  dockerfile: () => import('shiki/langs/dockerfile.mjs'),
}

const htmlCache = new LRUCache<string, string>({
  max: 150,
})

let highlighterPromise: Promise<HighlighterCore> | null = null
const loadedLangs = new Set<string>()
const loadingLangPromises = new Map<string, Promise<void>>()

export function normalizeShikiLang(rawLang?: string): string {
  const clean = rawLang?.trim().toLowerCase() || 'text'
  return LANG_ALIASES[clean] ?? clean
}

async function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([
      import('shiki/themes/github-light.mjs'),
      import('shiki/themes/github-dark.mjs'),
    ]).then(([lightTheme, darkTheme]) =>
      createHighlighterCore({
        themes: [lightTheme.default as never, darkTheme.default as never],
        langs: [],
        engine: createJavaScriptRegexEngine({ forgiving: true }),
      })
    )
  }
  return highlighterPromise
}

async function ensureLanguageLoaded(
  highlighter: HighlighterCore,
  lang: string
): Promise<boolean> {
  if (loadedLangs.has(lang)) return true
  const loader = LANG_LOADERS[lang]
  if (!loader) return false

  let pending = loadingLangPromises.get(lang)
  if (!pending) {
    pending = loader()
      .then(mod => highlighter.loadLanguage(mod.default as never))
      .then(() => {
        loadedLangs.add(lang)
      })
      .finally(() => {
        loadingLangPromises.delete(lang)
      })
    loadingLangPromises.set(lang, pending)
  }
  await pending
  return loadedLangs.has(lang)
}

export async function highlightCodeToHtml(
  code: string,
  rawLang?: string
): Promise<string | null> {
  const lang = normalizeShikiLang(rawLang)
  if (lang === 'text' || code.length > 20000 || !LANG_LOADERS[lang]) {
    return null
  }

  const cacheKey = `${lang}:${code}`
  const cached = htmlCache.get(cacheKey)
  if (cached !== undefined) {
    return cached
  }

  const highlighter = await getHighlighter()
  const ok = await ensureLanguageLoaded(highlighter, lang)
  if (!ok) return null

  const html = highlighter.codeToHtml(code, {
    lang,
    themes: {
      light: 'github-light',
      dark: 'github-dark',
    },
    defaultColor: false,
  })
  htmlCache.set(cacheKey, html)
  return html
}

export function getCachedHighlightHtml(
  code: string,
  rawLang?: string
): string | null {
  const lang = normalizeShikiLang(rawLang)
  if (lang === 'text' || code.length > 20000) return null
  return htmlCache.get(`${lang}:${code}`) ?? null
}
