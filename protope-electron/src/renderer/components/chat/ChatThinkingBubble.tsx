import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { ChatMessage } from '@shared/types/ai'

interface ChatThinkingBubbleProps {
  message: ChatMessage
}

export function ChatThinkingBubble({ message }: ChatThinkingBubbleProps) {
  const [collapsed, setCollapsed] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const isStreaming = Boolean(message.isStreaming)
  const charCount = message.content.length

  useEffect(() => {
    if (collapsed || !isStreaming) return
    const el = contentRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [charCount, collapsed, isStreaming])

  if (!charCount && !isStreaming) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: isStreaming ? 0 : 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="flex justify-start"
    >
      <div className="max-w-[92%] w-full rounded-2xl rounded-bl-md border border-border-subtle bg-surface-elevated/80">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-border-subtle/40"
        >
          <span className="w-3 h-3 shrink-0 inline-flex items-center justify-center text-[11px] text-violet-400">
            {isStreaming ? (
              <span className="w-3 h-3 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <span aria-hidden>·</span>
            )}
          </span>
          <span className="flex-1 min-w-0 text-[12px] text-foreground">思考过程</span>
          <span className="w-16 text-right text-[10px] text-foreground-subtle shrink-0 tabular-nums">
            {charCount > 0 ? `${charCount} 字` : '思考中…'}
          </span>
          <span className="w-8 text-right text-[10px] text-foreground-subtle shrink-0">
            {collapsed ? '展开' : '收起'}
          </span>
        </button>

        {!collapsed ? (
          <div
            ref={contentRef}
            className="mx-3 mb-3 max-h-40 overflow-y-auto rounded-lg border border-border-subtle/70 bg-surface/60 px-2.5 py-2 text-foreground-muted [overflow-anchor:none]"
          >
            {charCount > 0 ? (
              <pre className="text-[11px] leading-relaxed whitespace-pre-wrap break-words font-sans">
                {message.content}
              </pre>
            ) : isStreaming ? (
              <p className="text-[11px] text-foreground-subtle">正在思考…</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.div>
  )
}
