import { memo, useMemo, useState } from 'react'
import { getLanguageLabel } from '@shared/code/languageLabels'
import { ChatBlockHeader, ChatBlockIconButton } from './ChatBlockHeader'
import { highlightCode } from './highlightCode'

interface ChatCodeBlockProps {
  code: string
  language: string
  compact?: boolean
}

export const ChatCodeBlock = memo(function ChatCodeBlock({
  code,
  language,
  compact = false
}: ChatCodeBlockProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [copied, setCopied] = useState(false)

  const label = useMemo(() => getLanguageLabel(language), [language])
  const highlighted = useMemo(() => highlightCode(code, language), [code, language])
  const codeText = compact ? 'text-[10px]' : 'text-[12px]'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore
    }
  }

  return (
    <div className="chat-code-block my-1.5 rounded-lg border border-border-subtle overflow-hidden bg-surface-elevated">
      <ChatBlockHeader
        title={label}
        actions={
          <>
            <ChatBlockIconButton label="复制" onClick={() => void handleCopy()} active={copied} />
            <ChatBlockIconButton
              label={collapsed ? '展开' : '收起'}
              onClick={() => setCollapsed((value) => !value)}
            />
          </>
        }
      />

      {!collapsed ? (
        <pre className={`overflow-x-auto p-3 m-0 ${codeText} leading-relaxed`}>
          <code
            className="hljs font-mono block"
            dangerouslySetInnerHTML={{ __html: highlighted.html }}
          />
        </pre>
      ) : null}
    </div>
  )
})
