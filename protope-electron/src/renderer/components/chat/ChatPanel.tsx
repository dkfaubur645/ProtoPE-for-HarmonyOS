import { useRef, useEffect, useState, useCallback, DragEvent } from 'react'
import { motion } from 'framer-motion'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAIChat } from '@renderer/hooks/useAIChat'
import { clearChatHistory } from '@renderer/services/chat/chatHistory'
import { ChatMessage } from './ChatMessage'
import { ChatPlanConfirmBubble } from './ChatPlanConfirmBubble'
import { ChatInput } from './ChatInput'
import { buildFollowUpGenerationInstruction } from '@shared/ai/planConfirmation'
import type { ChatMessage as ChatMessageType } from '@shared/types/ai'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import {
  hasProtopeFileDrag,
  getProtopeFileDragPath,
  isAttachableProjectFile
} from '@renderer/components/file-tree/internal-drag-utils'
import {
  hasExternalFiles,
  getExternalFilePaths,
  filterAllowedUploadPaths
} from '@renderer/components/file-tree/external-drop-utils'

const SCROLL_BOTTOM_THRESHOLD = 80

function isNearBottom(element: HTMLDivElement): boolean {
  return element.scrollHeight - element.scrollTop - element.clientHeight < SCROLL_BOTTOM_THRESHOLD
}

export function ChatPanel() {
  const messages = useChatStore((s) => s.messages)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const setInput = useChatStore((s) => s.setInput)
  const updatePlanConfirmStatus = useChatStore((s) => s.updatePlanConfirmStatus)
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const ipc = useIPC()
  const { sendMessage, sendPlanFollowUp, abortGeneration, attachFileByPath } = useAIChat()
  const scrollRef = useRef<HTMLDivElement>(null)
  const lastMessageCountRef = useRef(0)
  const stickToBottomRef = useRef(true)
  const [isDragOver, setIsDragOver] = useState(false)
  const [confirmClearOpen, setConfirmClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    stickToBottomRef.current = isNearBottom(el)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    const grew = messages.length > lastMessageCountRef.current
    lastMessageCountRef.current = messages.length

    if (!grew && !stickToBottomRef.current) return

    const frame = window.requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: isStreaming ? 'auto' : 'smooth'
      })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [messages, isStreaming])

  const handleAttachDrop = async (e: DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)

    if (hasProtopeFileDrag(e)) {
      const path = getProtopeFileDragPath(e)
      if (path && isAttachableProjectFile(path)) {
        await attachFileByPath(path)
      }
      return
    }

    if (!hasExternalFiles(e)) return
    const paths = filterAllowedUploadPaths(getExternalFilePaths(e))
    for (const path of paths) {
      await attachFileByPath(path)
    }
  }

  const handleClearHistory = async () => {
    if (!rootPath || clearing) return
    setClearing(true)
    try {
      await clearChatHistory(ipc, rootPath)
      setConfirmClearOpen(false)
    } finally {
      setClearing(false)
    }
  }

  const handleConfirmPlan = (planMessage: ChatMessageType) => {
    const pc = planMessage.planConfirm
    if (!pc || pc.status !== 'pending') return
    const followUp = buildFollowUpGenerationInstruction(
      pc.originalUserMessage,
      pc.requirements,
      pc.plan
    )
    updatePlanConfirmStatus(planMessage.id, 'confirmed')
    void sendPlanFollowUp({
      overrideUserMessage: followUp,
      originalUserMessage: pc.originalUserMessage
    })
  }

  return (
    <div
      className={`flex flex-col h-full bg-surface transition-colors ${isDragOver ? 'bg-accent/5' : ''}`}
      onDragOver={(e) => {
        if (hasProtopeFileDrag(e) || hasExternalFiles(e)) {
          e.preventDefault()
          setIsDragOver(true)
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => void handleAttachDrop(e)}
    >
      <div className="panel-header justify-between">
        <span className="text-[10px] font-semibold text-foreground-subtle uppercase tracking-wider">
          AI 对话
        </span>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            disabled={isStreaming || clearing}
            className="p-1 rounded-md text-foreground-subtle hover:text-foreground hover:bg-border-subtle
                       disabled:opacity-40 disabled:pointer-events-none transition-colors"
            aria-label="清空聊天记录"
            title="清空聊天记录"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m1 0v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7h12Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M10 11v6M14 11v6"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ) : null}
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-3 min-h-0 [overflow-anchor:none]"
      >
        {messages.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center h-full text-center px-4 py-8"
          >
            <div className="text-2xl mb-3 opacity-30">✦</div>
            <p className="text-xs text-foreground-muted mb-1">AI 原型生成</p>
            <p className="text-[11px] text-foreground-subtle leading-relaxed">
              用自然语言描述页面，AI 将生成完整的 HTML / CSS / JS 并自动写入项目
            </p>
          </motion.div>
        ) : (
          messages.map((msg) =>
            msg.kind === 'plan-confirm' ? (
              <ChatPlanConfirmBubble key={msg.id} message={msg} onConfirm={handleConfirmPlan} />
            ) : (
              <ChatMessage key={msg.id} message={msg} />
            )
          )
        )}

        {isStreaming ? (
          <div className="flex items-center gap-2 text-[10px] text-foreground-subtle px-1">
            <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            生成中...
          </div>
        ) : null}
      </div>

      <ChatInput
        onSend={sendMessage}
        onAbort={abortGeneration}
        onAttachFile={attachFileByPath}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="清空聊天记录"
        message="确定要清空当前项目的全部 AI 对话记录吗？此操作不可撤销。"
        confirmLabel={clearing ? '清空中…' : '清空'}
        danger
        onCancel={() => {
          if (!clearing) setConfirmClearOpen(false)
        }}
        onConfirm={() => void handleClearHistory()}
      />
    </div>
  )
}
