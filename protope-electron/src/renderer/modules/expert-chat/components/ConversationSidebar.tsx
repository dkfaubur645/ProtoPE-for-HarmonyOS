import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { getConversationDisplayTitle } from '@shared/expert/conversationText'
import { exportConversationToWord } from '@renderer/services/expert/expertExport'
import { randomUUID } from '@renderer/utils/id'

interface ContextMenuState {
  x: number
  y: number
  conversationId: string
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} 天前`
  return new Date(timestamp).toLocaleDateString()
}

function showToast(title: string, message: string) {
  useAppStore.getState().setDemoToast({ id: randomUUID(), title, message })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
}

export function ConversationSidebar() {
  const ipc = useIPC()
  const conversations = useExpertChatStore((s) => s.conversations)
  const activeConversationId = useExpertChatStore((s) => s.activeConversationId)
  const setActiveConversationId = useExpertChatStore((s) => s.setActiveConversationId)
  const pinConversation = useExpertChatStore((s) => s.pinConversation)
  const deleteConversation = useExpertChatStore((s) => s.deleteConversation)
  const getExpertById = useExpertConfigStore((s) => s.getExpertById)

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [exportingId, setExportingId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!contextMenu) return

    const close = () => setContextMenu(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()

    window.addEventListener('click', close)
    window.addEventListener('contextmenu', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('contextmenu', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])

  const contextConversation = contextMenu
    ? conversations.find((item) => item.id === contextMenu.conversationId)
    : undefined

  const handleExport = async (conversationId: string) => {
    const conversation = conversations.find((item) => item.id === conversationId)
    if (!conversation || exportingId) return

    setExportingId(conversationId)
    setContextMenu(null)
    try {
      const expert = getExpertById(conversation.expertId)
      const result = await exportConversationToWord(ipc, conversation, expert?.name)
      if (result.cancelled) return
      if (result.success) {
        showToast('导出成功', 'Word 文档已保存')
      } else {
        showToast('导出失败', result.error ?? '未知错误')
      }
    } finally {
      setExportingId(null)
    }
  }

  return (
    <aside className="flex flex-col w-[260px] shrink-0 border-r border-border-subtle bg-surface">
      <div className="p-3 border-b border-border-subtle">
        <button
          type="button"
          onClick={() => setActiveConversationId(null)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface-elevated
                     text-foreground hover:bg-accent/5 hover:border-accent/30 transition-colors"
        >
          + 新建对话
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2 min-h-0">
        {conversations.length === 0 ? (
          <p className="px-4 py-6 text-[11px] text-foreground-subtle text-center leading-relaxed">
            暂无历史对话
          </p>
        ) : (
          conversations.map((conversation) => {
            const expert = getExpertById(conversation.expertId)
            const isActive = conversation.id === activeConversationId
            const displayTitle = getConversationDisplayTitle(conversation.title)

            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => setActiveConversationId(conversation.id)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    conversationId: conversation.id
                  })
                }}
                className={`w-full px-3 py-2.5 text-left transition-colors border-l-2 ${
                  isActive
                    ? 'border-accent bg-accent/5'
                    : 'border-transparent hover:bg-surface-elevated'
                }`}
              >
                <div className="flex items-start gap-1.5">
                  {conversation.pinned ? (
                    <span className="text-[10px] text-accent mt-0.5" aria-hidden>
                      📌
                    </span>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-foreground truncate">{displayTitle}</div>
                    <div className="flex items-center gap-2 mt-1 min-w-0">
                      {expert ? (
                        <span className="text-[10px] text-accent truncate shrink-0">
                          @{expert.name}
                        </span>
                      ) : null}
                      <span className="text-[10px] text-foreground-subtle truncate">
                        {formatRelativeTime(conversation.updatedAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>

      <AnimatePresence>
        {contextMenu && contextConversation ? (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12 }}
            className="fixed z-[200] min-w-[148px] py-1 rounded-lg border border-border bg-surface-elevated shadow-panel"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onMouseDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <button
              type="button"
              className="w-full px-3 py-1.5 text-left text-xs text-foreground hover:bg-surface transition-colors"
              onClick={() => {
                pinConversation(contextConversation.id, !contextConversation.pinned)
                setContextMenu(null)
              }}
            >
              {contextConversation.pinned ? '取消置顶' : '置顶'}
            </button>
            <button
              type="button"
              disabled={exportingId === contextConversation.id}
              className="w-full px-3 py-1.5 text-left text-xs text-foreground hover:bg-surface transition-colors disabled:opacity-50"
              onClick={() => void handleExport(contextConversation.id)}
            >
              {exportingId === contextConversation.id ? '导出中…' : '导出 Word'}
            </button>
            <button
              type="button"
              className="w-full px-3 py-1.5 text-left text-xs text-danger hover:bg-danger/10 transition-colors"
              onClick={() => {
                setDeleteTargetId(contextConversation.id)
                setContextMenu(null)
              }}
            >
              删除
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="删除对话"
        message="确定要删除这条对话记录吗？此操作不可撤销。"
        confirmLabel="删除"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) {
            deleteConversation(deleteTargetId)
          }
          setDeleteTargetId(null)
        }}
      />
    </aside>
  )
}
