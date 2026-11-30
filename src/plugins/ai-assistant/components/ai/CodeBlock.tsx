import { useEffect, useState } from 'react'
import { Check, Copy, Play } from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { useCopyToClipboard } from '@/shared/hooks/use-copy-to-clipboard'
import { cn } from '@/shared/lib/utils'
import {
  getCachedHighlightHtml,
  highlightCodeToHtml,
  normalizeShikiLang,
} from '../../services/shiki-highlighter'

interface CodeBlockProps {
  code: string
  language?: string
  isStreaming?: boolean
  onApplyCode?: (code: string, language?: string) => void
}

export function CodeBlock({
  code,
  language,
  isStreaming = false,
  onApplyCode,
}: CodeBlockProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const { copied, copy } = useCopyToClipboard()
  const [highlighted, setHighlighted] = useState<{
    key: string
    html: string
  } | null>(null)

  const lang = normalizeShikiLang(language)
  const highlightKey = `${lang}:${code}`
  const cachedHtml = getCachedHighlightHtml(code, lang)

  useEffect(() => {
    if (isStreaming || lang === 'text' || code.length > 20000 || cachedHtml) {
      return
    }

    let cancelled = false
    void highlightCodeToHtml(code, lang)
      .then(html => {
        if (!cancelled && html) {
          setHighlighted({ key: highlightKey, html })
        }
      })
      .catch(() => {
        // Fallback to plain pre/code rendering
      })

    return () => {
      cancelled = true
    }
  }, [code, lang, isStreaming, highlightKey, cachedHtml])

  const highlightedHtml =
    cachedHtml ??
    (lang !== 'text' &&
    code.length <= 20000 &&
    highlighted?.key === highlightKey
      ? highlighted.html
      : null)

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
              title={t('codeBlock.applyTitle')}
            >
              <Play className="h-2.5 w-2.5" />
              {t('codeBlock.apply')}
            </button>
          )}
          <button
            type="button"
            onClick={() => void copy(code)}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors hover:bg-foreground/8 hover:text-foreground"
            title={t('codeBlock.copyTitle')}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                <span>{t('codeBlock.copied')}</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{t('codeBlock.copy')}</span>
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
