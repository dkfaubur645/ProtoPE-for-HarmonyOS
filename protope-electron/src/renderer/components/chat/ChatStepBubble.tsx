import { useState } from 'react'
import { motion } from 'framer-motion'
import type { ChatMessage } from '@shared/types/ai'

interface ChatStepBubbleProps {
  message: ChatMessage
}

const statusLabel: Record<NonNullable<ChatMessage['step']>['status'], string> = {
  running: '进行中',
  completed: '已完成',
  failed: '失败'
}

const statusColor: Record<NonNullable<ChatMessage['step']>['status'], string> = {
  running: 'text-accent',
  completed: 'text-success',
  failed: 'text-danger'
}

export function ChatStepBubble({ message }: ChatStepBubbleProps) {
  const [expanded, setExpanded] = useState(false)
  const step = message.step
  if (!step) return null

  const hasDetail = Boolean(step.detail.trim())

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex justify-start"
    >
      <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-border-subtle bg-surface-elevated/80 text-[12px]">
        <button
          type="button"
          onClick={() => hasDetail && setExpanded((value) => !value)}
          className={`w-full flex items-center gap-2 px-3 py-2 text-left ${
            hasDetail ? 'hover:bg-border-subtle/40' : 'cursor-default'
          }`}
        >
          {step.status === 'running' ? (
            <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0" />
          ) : (
            <span className={`text-[11px] font-mono shrink-0 ${statusColor[step.status]}`}>
              {step.status === 'completed' ? '✓' : '✕'}
            </span>
          )}

          <span className="flex-1 min-w-0 text-foreground">{step.label}</span>

          <span className={`text-[10px] shrink-0 ${statusColor[step.status]}`}>
            {statusLabel[step.status]}
          </span>

          {hasDetail ? (
            <span className="text-[10px] text-foreground-subtle shrink-0">
              {expanded ? '收起' : '展开'}
            </span>
          ) : null}
        </button>

        {expanded && hasDetail ? (
          <div className="px-3 pb-2.5 border-t border-border-subtle/60">
            <pre className="mt-2 text-[11px] leading-relaxed text-foreground-muted whitespace-pre-wrap break-words font-mono">
              {step.detail}
            </pre>
          </div>
        ) : null}
      </div>
    </motion.div>
  )
}
