import { useEffect, useState } from 'react'
import { Check, Copy, Play } from 'lucide-react'
import { codeToHtml } from 'shiki'
import { cn } from '@/shared/lib/utils'

interface CodeBlockProps {
  code: string
  language?: string
  onApplyCode?: (code: string, language?: string) => void
}

function detectDarkMode(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.classList.contains('dark')
}

export function CodeBlock({ code, language, onApplyCode }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const [highlighted, setHighlighted] = useState<{
    key: string
    html: string
  } | null>(null)
  const [isDark, setIsDark] = useState<boolean>(detectDarkMode)

  const lang = language?.trim().toLowerCase() || 'text'
  const highlightKey = `${lang}:${isDark ? 'dark' : 'light'}:${code}`

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => {
      setIsDark(detectDarkMode())
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    if (lang === 'text' || code.length > 20000) {
      return
    }

    codeToHtml(code, {
      lang,
      theme: isDark ? 'github-dark' : 'github-light',
    })
      .then(html => {
        if (!cancelled) setHighlighted({ key: highlightKey, html })
      })
      .catch(() => {
        // Fallback to plain pre/code rendering
      })

    return () => {
      cancelled = true
    }
  }, [code, lang, isDark, highlightKey])

  const highlightedHtml =
    lang !== 'text' && code.length <= 20000 && highlighted?.key === highlightKey
      ? highlighted.html
      : null

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-border/70 bg-muted/40">
      <div className="flex items-center justify-between border-b border-border/60 bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground">
        <span className="font-mono font-medium uppercase">
          {language || 'text'}
        </span>
        <div className="flex items-center gap-1">
          {onApplyCode && (
            <button
              type="button"
              onClick={() => onApplyCode(code, language)}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-brand transition-colors hover:bg-brand-soft"
              title="发送到主画布工作区"
            >
              <Play className="h-2.5 w-2.5" />
              应用
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors hover:bg-foreground/8 hover:text-foreground"
            title="复制代码"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                <span>已复制</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>复制</span>
              </>
            )}
          </button>
        </div>
      </div>

      {highlightedHtml ? (
        <div
          className={cn(
            'overflow-x-auto text-[11px] leading-relaxed [&>pre]:!m-0 [&>pre]:!bg-transparent [&>pre]:p-2.5 [&>pre]:font-mono'
          )}
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      ) : (
        <pre className="overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
          <code>{code}</code>
        </pre>
      )}
    </div>
  )
}
