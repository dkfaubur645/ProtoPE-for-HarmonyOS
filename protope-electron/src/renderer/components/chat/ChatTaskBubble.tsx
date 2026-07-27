import { useState } from 'react'
import { motion } from 'framer-motion'
import type { ChatMessage, GenerationTaskItem } from '@shared/types/ai'

interface ChatTaskBubbleProps {
  message: ChatMessage
}

const statusIcon: Record<GenerationTaskItem['status'], string> = {
  pending: '○',
  running: '◉',
  completed: '✓',
  failed: '✕'
}

const statusColor: Record<GenerationTaskItem['status'], string> = {
  pending: 'text-foreground-subtle',
  running: 'text-accent',
  completed: 'text-success',
  failed: 'text-danger'
}

export function ChatTaskBubble({ message }: ChatTaskBubbleProps) {
  const [expanded, setExpanded] = useState(true)
  const taskList = message.taskList
  if (!taskList || taskList.items.length === 0) return null

  const completed = taskList.items.filter((item) => item.status === 'completed').length
  const total = taskList.items.length
  const allDone = completed === total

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
          onClick={() => setExpanded((value) => !value)}
          className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-border-subtle/40"
        >
          {!allDone ? (
            <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0" />
          ) : (
            <span className="text-[11px] font-mono shrink-0 text-success">✓</span>
          )}

          <span className="flex-1 min-w-0 text-foreground">{taskList.label}</span>

          <span className={`text-[10px] shrink-0 ${allDone ? 'text-success' : 'text-accent'}`}>
            {completed}/{total}
          </span>

          <span className="text-[10px] text-foreground-subtle shrink-0">
            {expanded ? '收起' : '展开'}
          </span>
        </button>

        {expanded ? (
          <ul className="px-3 pb-2.5 border-t border-border-subtle/60 space-y-1.5 pt-2">
            {taskList.items.map((item) => (
              <li key={item.id} className="flex items-start gap-2">
                <span
                  className={`text-[11px] font-mono shrink-0 mt-0.5 ${statusColor[item.status]} ${
                    item.status === 'running' ? 'animate-pulse' : ''
                  }`}
                >
                  {item.status === 'running' ? (
                    <span className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  ) : (
                    statusIcon[item.status]
                  )}
                </span>
                <span
                  className={`flex-1 min-w-0 leading-relaxed ${
                    item.status === 'completed'
                      ? 'text-foreground-muted line-through decoration-foreground-subtle/60'
                      : item.status === 'failed'
                        ? 'text-danger'
                        : 'text-foreground'
                  }`}
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </motion.div>
  )
}
