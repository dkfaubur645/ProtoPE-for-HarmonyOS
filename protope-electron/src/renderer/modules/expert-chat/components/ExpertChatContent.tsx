import { useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useExpertChat } from '@renderer/hooks/useExpertChat'
import { useExpertChatLayoutContext } from '../ExpertChatLayoutContext'
import { ExpertChatMessage } from './ExpertChatMessage'
import { ExpertChatInput } from './ExpertChatInput'
import { ChatMessageSelectionToolbar } from '@renderer/components/chat/ChatMessageSelectionToolbar'
import { ChatThinkingBubble } from '@renderer/components/chat/ChatThinkingBubble'
import { ChatStepBubble } from '@renderer/components/chat/ChatStepBubble'

const SCROLL_BOTTOM_THRESHOLD = 64

function isNearBottom(element: HTMLDivElement): boolean {
  return element.scrollHeight - element.scrollTop - element.clientHeight < SCROLL_BOTTOM_THRESHOLD
}

export function ExpertChatContent() {
  const activeConversationId = useExpertChatStore((s) => s.activeConversationId)
  const conversations = useExpertChatStore((s) => s.conversations)
  const isStreaming = useExpertChatStore((s) => s.isStreaming)
  const { sendMessage, abortGeneration } = useExpertChat()
  const { chatContainerClassName, chatOuterClassName } = useExpertChatLayoutContext()
  const setQuotedText = useExpertChatStore((s) => s.setQuotedText)
  const scrollRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const lastMessageCountRef = useRef(0)
  const stickToBottomRef = useRef(true)

  const activeConversation = conversations.find((item) => item.id === activeConversationId)
  const messages = activeConversation?.messages ?? []

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    stickToBottomRef.current = isNearBottom(el)
  }, [])

  useEffect(() => {
    stickToBottomRef.current = true
    lastMessageCountRef.current = 0
  }, [activeConversationId])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    const messageCount = messages.length
    const grew = messageCount > lastMessageCountRef.current
    lastMessageCountRef.current = messageCount

    if (isStreaming && !grew && !stickToBottomRef.current) return
    if (!grew && !stickToBottomRef.current) return

    el.scrollTo({
      top: el.scrollHeight,
      behavior: isStreaming ? 'auto' : 'smooth'
    })
  }, [messages, isStreaming])

  if (!activeConversationId || !activeConversation) {
    return (
      <div className={`flex flex-1 flex-col items-center justify-center py-8 min-h-0 ${chatOuterClassName}`}>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={chatContainerClassName}
        >
          <div className="text-center mb-8">
            <div className="text-2xl mb-3 opacity-30">✦</div>
            <p className="text-sm text-foreground-muted mb-1">与 AI 专家对话</p>
            <p className="text-xs text-foreground-subtle leading-relaxed">
              输入 @ 选择专家，获取全维度建议与方案
            </p>
          </div>
          <ExpertChatInput centered onSend={sendMessage} onAbort={abortGeneration} />
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto min-h-0"
      >
        <div
          ref={messagesContainerRef}
          className={`${chatContainerClassName} ${chatOuterClassName} py-4 space-y-3`}
        >
          {messages.map((message) => {
            if (message.kind === 'step') {
              return <ChatStepBubble key={message.id} message={message} />
            }
            if (message.kind === 'thinking') {
              return <ChatThinkingBubble key={message.id} message={message} />
            }
            if (message.role !== 'user' && message.role !== 'assistant') return null

            return (
              <ExpertChatMessage
                key={message.id}
                message={message}
                conversationId={activeConversation.id}
              />
            )
          })}
          {isStreaming ? (
            <div className="flex items-center gap-2 text-[10px] text-foreground-subtle px-1">
              <span className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              回复中...
            </div>
          ) : null}
        </div>
        <ChatMessageSelectionToolbar
          containerRef={messagesContainerRef}
          onQuote={setQuotedText}
        />
      </div>

      <div className={`shrink-0 py-3 ${chatOuterClassName}`}>
        <div className={chatContainerClassName}>
          <ExpertChatInput onSend={sendMessage} onAbort={abortGeneration} />
        </div>
      </div>
    </div>
  )
}
