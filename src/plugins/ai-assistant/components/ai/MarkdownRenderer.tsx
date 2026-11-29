import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CodeBlock } from './CodeBlock'

interface MarkdownRendererProps {
  content: string
  onApplyCode?: (code: string, language?: string) => void
}

export function MarkdownRenderer({
  content,
  onApplyCode,
}: MarkdownRendererProps) {
  return (
    <div className="space-y-2 text-xs leading-relaxed text-foreground break-words">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-4">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-4">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => (
            <h1 className="pt-1 text-sm font-semibold">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="pt-1 text-[13px] font-semibold">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="pt-0.5 text-xs font-semibold">{children}</h3>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-brand/50 pl-2.5 text-muted-foreground">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-brand underline underline-offset-2 hover:opacity-80"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-lg border border-border/70">
              <table className="w-full border-collapse text-[11px]">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border/70 bg-muted/50 px-2 py-1 text-start font-medium">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border/40 px-2 py-1 align-top">
              {children}
            </td>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const match = /language-([^\s]+)/.exec(className ?? '')
            const raw = String(children).replace(/\n$/, '')
            const isBlock = Boolean(match) || raw.includes('\n')
            if (isBlock) {
              return (
                <CodeBlock
                  code={raw}
                  language={match?.[1]}
                  onApplyCode={onApplyCode}
                />
              )
            }
            return (
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
                {children}
              </code>
            )
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  )
}
