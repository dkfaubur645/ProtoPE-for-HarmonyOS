import { memo, useState } from 'react'
import { motion } from 'framer-motion'
import type { ChatMessage as ChatMessageType } from '@shared/types/ai'
import { ChatMarkdown } from '@renderer/components/chat/ChatMarkdown'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import {
  copyText,
  exportMessagePairToWord
} from '@renderer/services/expert/expertExport'
import { randomUUID } from '@renderer/utils/id'

interface ExpertChatMessageProps {
  message: ChatMessageType
  conversationId: string
}

function ActionIconButton({
  label,
  onClick,
  danger = false
}: {
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`p-1 rounded-md transition-colors ${
        danger
          ? 'text-foreground-subtle hover:text-danger hover:bg-danger/10'
          : 'text-foreground-subtle hover:text-foreground hover:bg-surface-elevated'
      }`}
    >
      {label === '复制' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7 15H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      ) : label === '下载' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 4v10m0 0 4-4m-4 4-4-4M5 20h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m1 0v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7h12Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}

function showToast(title: string, message: string) {
  useAppStore.getState().setDemoToast({ id: randomUUID(), title, message })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
}

export const ExpertChatMessage = memo(function ExpertChatMessage({
  message,
  conversationId
}: ExpertChatMessageProps) {
  const ipc = useIPC()
  const isStreaming = useExpertChatStore((s) => s.isStreaming)
  const removeMessagePair = useExpertChatStore((s) => s.removeMessagePair)
  const getExpertById = useExpertConfigStore((s) => s.getExpertById)
  const getActiveConversation = useExpertChatStore((s) => s.getActiveConversation)
  const [busy, setBusy] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const isUser = message.role === 'user'
  const canInteract = !message.isStreaming && !isStreaming && Boolean(message.content.trim())

  const handleCopy = async () => {
    const ok = await copyText(message.content)
    showToast(ok ? '已复制' : '复制失败', ok ? '内容已复制到剪贴板' : '请检查剪贴板权限')
  }

  const handleDownload = async () => {
    const conversation = getActiveConversation()
    if (!conversation || busy) return

    setBusy(true)
    try {
      const expert = getExpertById(conversation.expertId)
      const result = await exportMessagePairToWord(
        ipc,
        conversation,
        message,
        expert?.name
      )
      if (result.cancelled) return
      if (result.success) {
        showToast('导出成功', 'Word 文档已保存')
      } else {
        showToast('导出失败', result.error ?? '未知错误')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = () => {
    removeMessagePair(conversationId, message.id)
    showToast('已删除', '该组问答已从对话中移除')
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
      >
        <div
          data-chat-message-bubble
          className={`
          max-w-[92%] px-3 py-2 rounded-2xl text-[13px] leading-relaxed
          ${isUser
            ? 'bg-accent text-accent-foreground rounded-br-md chat-user-bubble'
            : 'bg-surface border border-border-subtle text-foreground rounded-bl-md'
          }
        `}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : message.content ? (
            message.isStreaming ? (
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            ) : (
              <ChatMarkdown
                content={message.content}
                citationSources={message.searchSources}
                isStreaming={false}
                showDiagramSource
              />
            )
          ) : null}
        </div>

        {canInteract ? (
          <div
            className={`flex items-center gap-0.5 mt-1 opacity-0 group-hover:opacity-100 transition-opacity ${
              isUser ? 'pr-1' : 'pl-1'
            }`}
          >
            <ActionIconButton label="复制" onClick={() => void handleCopy()} />
            {!isUser ? (
              <>
                <ActionIconButton label="下载" onClick={() => void handleDownload()} />
                <ActionIconButton
                  label="删除"
                  onClick={() => setConfirmDeleteOpen(true)}
                  danger
                />
              </>
            ) : null}
          </div>
        ) : null}
      </motion.div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="删除这条回复？"
        message="将一并删除对应的提问与回复，此操作不可撤销。"
        confirmLabel="删除"
        danger
        onConfirm={() => {
          handleDelete()
          setConfirmDeleteOpen(false)
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  )
})
