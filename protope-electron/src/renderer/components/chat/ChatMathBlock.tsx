import { memo, useMemo, useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { repairMathCode } from '@shared/code/detectDiagramKind'
import { ChatBlockHeader, ChatBlockIconButton } from './ChatBlockHeader'

interface ChatMathBlockProps {
  code: string
  compact?: boolean
}

function renderLatex(source: string): { html: string; error: string | null } {
  const trimmed = source.trim()
  if (!trimmed) return { html: '', error: null }

  const attempts = [trimmed, repairMathCode(trimmed)]

  for (const attempt of attempts) {
    if (!attempt) continue
    try {
      const html = katex.renderToString(attempt, {
        displayMode: true,
        throwOnError: true,
        strict: 'ignore'
      })
      return { html, error: null }
    } catch {
      // try next repair pass
    }
  }

  try {
    const html = katex.renderToString(repairMathCode(trimmed), {
      displayMode: true,
      throwOnError: false,
      strict: 'ignore'
    })
    return { html, error: null }
  } catch (error) {
    return {
      html: '',
      error: error instanceof Error ? error.message : '公式渲染失败'
    }
  }
}

export const ChatMathBlock = memo(function ChatMathBlock({
  code,
  compact = false
}: ChatMathBlockProps) {
  const [collapsed, setCollapsed] = useState(false)

  const rendered = useMemo(() => renderLatex(code), [code])

  const codeText = compact ? 'text-[10px]' : 'text-[12px]'

  return (
    <div className="chat-math-block my-1.5 rounded-lg border border-border-subtle overflow-hidden bg-surface-elevated">
      <ChatBlockHeader
        title="数学公式"
        actions={
          <ChatBlockIconButton
            label={collapsed ? '展开' : '收起'}
            onClick={() => setCollapsed((value) => !value)}
          />
        }
      />

      {!collapsed ? (
        <div className={`px-3 py-3 overflow-x-auto ${codeText}`}>
          {rendered.error ? (
            <pre className="font-mono text-danger whitespace-pre-wrap break-words">{code}</pre>
          ) : (
            <div
              className="katex-display text-foreground"
              dangerouslySetInnerHTML={{ __html: rendered.html }}
            />
          )}
        </div>
      ) : null}
    </div>
  )
})
