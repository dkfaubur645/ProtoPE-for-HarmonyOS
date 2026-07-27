import { isValidElement, useMemo, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import type { Components } from 'react-markdown'
import type { ChatSearchSource } from '@shared/types/ai'
import { detectDiagramKind, sankeyHasNonAsciiFields, sankeyCsvToEchartsJson } from '@shared/code/detectDiagramKind'
import { extractCodeText } from '@shared/code/languageLabels'
import { injectCitationLinks, parseCitationHref } from '@shared/webSearch/citationMarkdown'
import { stripWebSearchArtifacts } from '@shared/webSearch/sanitizeWebSearchArtifacts'
import { normalizeLatexDelimiters } from '@shared/markdown/latexDelimiters'
import { CitationRef } from '@renderer/modules/expert-chat/components/CitationRef'
import { ChatCodeBlock } from './ChatCodeBlock'
import { ChatDiagramBlock } from './ChatDiagramBlock'
import { ChatEchartsBlock } from './ChatEchartsBlock'
import { ChatMathBlock } from './ChatMathBlock'
import 'katex/dist/katex.min.css'

interface ChatMarkdownProps {
  content: string
  compact?: boolean
  isStreaming?: boolean
  showDiagramSource?: boolean
  citationSources?: ChatSearchSource[]
  /** When true, h1/h2/h3 elements get a data-heading-id attribute for TOC navigation. */
  generateHeadingIds?: boolean
  /** When true, allows raw HTML in markdown (e.g. for embedded iframes). */
  allowRawHtml?: boolean
  /** When true, h2/h3 headings get progressive left indentation. */
  headingIndent?: boolean
}

function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function parseCodeBlock(children: ReactNode): { code: string; language: string } | null {
  if (!isValidElement(children)) return null

  const className = typeof children.props.className === 'string' ? children.props.className : ''
  const match = /language-([\w-+#.]+)/.exec(className)
  const language = match?.[1] ?? ''
  const code = extractCodeText(children.props.children)

  if (!code && !language) return null
  return { code, language }
}

function buildMarkdownComponents(
  compact: boolean,
  isStreaming: boolean,
  showDiagramSource = false,
  citationSources?: ChatSearchSource[],
  generateHeadingIds = false,
  headingIndent = false
): Components {
  const text = compact ? 'text-[11px]' : 'text-[13px]'
  const codeText = compact ? 'text-[10px]' : 'text-[12px]'

  const headingAttrs = (children: ReactNode) => {
    if (!generateHeadingIds) return {}
    const textContent = typeof children === 'string'
      ? children
      : Array.isArray(children)
        ? children.filter((c): c is string => typeof c === 'string').join('')
        : ''
    return { 'data-heading-id': headingId(textContent) }
  }

  return {
    p: ({ children }) => <p className={`mb-1.5 last:mb-0 leading-relaxed ${text}`}>{children}</p>,
    h1: ({ children }) => (
      <h1 className={`${compact ? 'text-sm' : 'text-base'} font-semibold mb-1.5 mt-1 first:mt-0`} {...headingAttrs(children)}>
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 className={`${compact ? 'text-[12px]' : 'text-sm'} font-semibold mb-1.5 mt-1.5 first:mt-0 ${headingIndent ? 'ml-2' : ''}`} {...headingAttrs(children)}>
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className={`${compact ? 'text-[11px]' : 'text-sm'} font-medium mb-1 mt-1.5 first:mt-0 ${headingIndent ? 'ml-4' : ''}`} {...headingAttrs(children)}>
        {children}
      </h3>
    ),
    ul: ({ children }) => <ul className={`list-disc pl-4 mb-1.5 space-y-0.5 ${text}`}>{children}</ul>,
    ol: ({ children }) => <ol className={`list-decimal pl-4 mb-1.5 space-y-0.5 ${text}`}>{children}</ol>,
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    blockquote: ({ children }) => (
      <blockquote className={`border-l-2 border-accent/30 pl-2.5 my-1.5 text-foreground-muted italic ${text}`}>
        {children}
      </blockquote>
    ),
    a: ({ href, children }) => {
      const citationIndex = parseCitationHref(href)
      if (citationIndex !== null && citationSources) {
        const source = citationSources[citationIndex - 1]
        return <CitationRef index={citationIndex} source={source} />
      }

      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline underline-offset-2 hover:opacity-80"
        >
          {children}
        </a>
      )
    },
    code: ({ className, children }) => {
      const isBlock = /language-/.test(className ?? '')
      if (isBlock) {
        return (
          <code className={`${className ?? ''} font-mono whitespace-pre-wrap break-words`}>
            {children}
          </code>
        )
      }
      return (
        <code className={`px-1 py-0.5 rounded bg-accent-muted ${codeText} font-mono`}>
          {children}
        </code>
      )
    },
    pre: ({ children }) => {
      const parsed = parseCodeBlock(children)
      if (parsed) {
        const kind = detectDiagramKind(parsed.language, parsed.code)
        if (kind === 'mermaid') {
          // Mermaid v11 sankey-beta lexer only accepts ASCII (U+0020..U+007E).
          // CJK / non-ASCII fields throw `Expecting 'DQUOTE', got 'ESCAPED_TEXT'`,
          // so re-render the same data through ECharts sankey series instead.
          if (sankeyHasNonAsciiFields(parsed.code)) {
            const echartsJson = sankeyCsvToEchartsJson(parsed.code)
            if (echartsJson) {
              return (
                <ChatEchartsBlock
                  code={echartsJson}
                  language="echarts"
                  compact={compact}
                  deferRender={isStreaming}
                  showSourceButton={showDiagramSource}
                />
              )
            }
          }
          return (
            <ChatDiagramBlock
              code={parsed.code}
              language={parsed.language}
              compact={compact}
              deferRender={isStreaming}
              showSourceButton={showDiagramSource}
            />
          )
        }
        if (kind === 'echarts') {
          return (
            <ChatEchartsBlock
              code={parsed.code}
              language={parsed.language}
              compact={compact}
              deferRender={isStreaming}
              showSourceButton={showDiagramSource}
            />
          )
        }
        if (kind === 'math') {
          return <ChatMathBlock code={parsed.code} compact={compact} />
        }
        return (
          <ChatCodeBlock code={parsed.code} language={parsed.language} compact={compact} />
        )
      }

      const fallbackCode = extractCodeText(children)
      return <ChatCodeBlock code={fallbackCode} language="" compact={compact} />
    },
    hr: () => <hr className="my-2 border-border-subtle" />,
    table: ({ children }) => (
      <div className="my-1.5 overflow-x-auto">
        <table className={`w-full text-left ${codeText} border-collapse`}>{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border border-border-subtle px-2 py-1 bg-surface font-medium">{children}</th>
    ),
    td: ({ children }) => (
      <td className="border border-border-subtle px-2 py-1">{children}</td>
    ),
    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>
  }
}

export function ChatMarkdown({
  content,
  compact = false,
  isStreaming = false,
  showDiagramSource = false,
  citationSources,
  generateHeadingIds = false,
  allowRawHtml = false,
  headingIndent = false
}: ChatMarkdownProps) {
  const markdownContent = useMemo(() => {
    let text = stripWebSearchArtifacts(content)
    if (citationSources?.length) {
      text = injectCitationLinks(text)
    }
    return normalizeLatexDelimiters(text)
  }, [content, citationSources])

  const components = compact
    ? buildMarkdownComponents(true, isStreaming, showDiagramSource, citationSources, generateHeadingIds, headingIndent)
    : isStreaming
      ? buildMarkdownComponents(false, true, showDiagramSource, citationSources, generateHeadingIds, headingIndent)
      : buildMarkdownComponents(false, false, showDiagramSource, citationSources, generateHeadingIds, headingIndent)

  const rehypePlugins = useMemo(() => {
    const plugins: typeof rehypeKatex[] = [rehypeKatex]
    if (allowRawHtml) plugins.push(rehypeRaw as never)
    return plugins
  }, [allowRawHtml])

  return (
    <div className={`chat-markdown break-words ${compact ? 'text-[11px]' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {markdownContent}
      </ReactMarkdown>
    </div>
  )
}
