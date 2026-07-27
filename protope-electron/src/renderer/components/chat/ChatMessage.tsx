import { memo } from 'react'
import { motion } from 'framer-motion'
import type { ChatMessage as ChatMessageType } from '@shared/types/ai'
import { ChatFileTag } from './ChatFileTag'
import { ChatMarkdown } from './ChatMarkdown'
import { ChatStepBubble } from './ChatStepBubble'
import { ChatTaskBubble } from './ChatTaskBubble'
import { ChatThinkingBubble } from './ChatThinkingBubble'
import { ChatPlanConfirmBubble } from './ChatPlanConfirmBubble'

interface ChatMessageProps {
  message: ChatMessageType
  onPlanConfirm?: (message: ChatMessageType) => void
}

function UserMessageContent({ message }: { message: ChatMessageType }) {
  if (message.segments?.length) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        {message.segments.map((segment, index) =>
          segment.type === 'text' ? (
            segment.value ? (
              <span key={`text-${index}`} className="whitespace-pre-wrap break-words">
                {segment.value}
              </span>
            ) : null
          ) : (
            <ChatFileTag key={segment.tag.id} file={segment.tag} onAccent />
          )
        )}
      </div>
    )
  }

  return (
    <>
      {message.attachedFiles && message.attachedFiles.length > 0 ? (
        <div className="flex flex-wrap gap-1 mb-2">
          {message.attachedFiles.map((file) => (
            <ChatFileTag key={file.id} file={file} onAccent />
          ))}
        </div>
      ) : null}

      {message.content ? (
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      ) : null}
    </>
  )
}

export const ChatMessage = memo(function ChatMessage({ message, onPlanConfirm }: ChatMessageProps) {
  if (message.kind === 'step') {
    return <ChatStepBubble message={message} />
  }

  if (message.kind === 'tasks') {
    return <ChatTaskBubble message={message} />
  }

  if (message.kind === 'thinking') {
    return <ChatThinkingBubble message={message} />
  }

  if (message.kind === 'plan-confirm') {
    return <ChatPlanConfirmBubble message={message} onConfirm={onPlanConfirm} />
  }

  const isUser = message.role === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`
          max-w-[92%] px-3 py-2 rounded-2xl text-[13px] leading-relaxed
          ${isUser
            ? 'bg-accent text-accent-foreground rounded-br-md chat-user-bubble'
            : 'bg-surface border border-border-subtle text-foreground rounded-bl-md'
          }
        `}
      >
        {isUser ? (
          <UserMessageContent message={message} />
        ) : message.content ? (
          <ChatMarkdown content={message.content} isStreaming={Boolean(message.isStreaming)} />
        ) : null}
      </div>
    </motion.div>
  )
})
