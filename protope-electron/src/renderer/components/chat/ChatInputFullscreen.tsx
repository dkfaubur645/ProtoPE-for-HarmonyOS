import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChatBlockIconButton } from './ChatBlockHeader'

interface ChatInputFullscreenProps {
  open: boolean
  title?: string
  value: string
  placeholder?: string
  disabled?: boolean
  canSend: boolean
  isStreaming: boolean
  onClose: () => void
  onChange: (value: string) => void
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  onSend: () => void
  onAbort: () => void
  footerStart?: ReactNode
  footerBeforeSend?: ReactNode
  renderOverlay?: (textareaRef: RefObject<HTMLTextAreaElement | null>) => ReactNode
}

export function ChatInputExpandButton({
  visible,
  onClick
}: {
  visible: boolean
  onClick: () => void
}) {
  if (!visible) return null
  return <ChatBlockIconButton label="全屏" onClick={onClick} />
}

export function ChatInputSendActions({
  isStreaming,
  canSend,
  onSend,
  onAbort
}: {
  isStreaming: boolean
  canSend: boolean
  onSend: () => void
  onAbort: () => void
}) {
  if (isStreaming) {
    return (
      <motion.button
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={onAbort}
        className="px-3 py-1 text-[11px] rounded-full bg-danger/15 text-danger
                   hover:bg-danger/25 transition-colors"
      >
        停止
      </motion.button>
    )
  }

  return (
    <motion.button
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={onSend}
      disabled={!canSend}
      className="px-3 py-1 text-[11px] rounded-full bg-accent text-accent-foreground
                 hover:bg-accent-hover disabled:opacity-40 transition-colors"
    >
      发送
    </motion.button>
  )
}

export function ChatInputFullscreen({
  open,
  title = '全屏输入',
  value,
  placeholder,
  disabled = false,
  canSend,
  isStreaming,
  onClose,
  onChange,
  onKeyDown,
  onSend,
  onAbort,
  footerStart,
  footerBeforeSend,
  renderOverlay
}: ChatInputFullscreenProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus()
      const length = textareaRef.current?.value.length ?? 0
      textareaRef.current?.setSelectionRange(length, length)
    }, 0)

    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onEscape)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onEscape)
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="chat-input-fullscreen fixed inset-0 z-[450] flex flex-col bg-surface"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border-subtle shrink-0">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <ChatBlockIconButton label="关闭" onClick={onClose} />
          </div>

          <div className="relative flex-1 min-h-0">
            <textarea
              ref={textareaRef}
              data-chat-input-fullscreen
              value={value}
              disabled={disabled}
              placeholder={placeholder}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={onKeyDown}
              className="absolute inset-0 w-full h-full px-4 py-4 bg-transparent text-[14px] text-foreground
                         placeholder:text-foreground-subtle outline-none resize-none overflow-y-auto
                         leading-relaxed disabled:opacity-50"
            />
            {renderOverlay?.(textareaRef)}
          </div>

          <div className="shrink-0 border-t border-border-subtle bg-surface-elevated px-4 py-3">
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {footerStart}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {footerBeforeSend}
                <ChatInputSendActions
                  isStreaming={isStreaming}
                  canSend={canSend}
                  onSend={onSend}
                  onAbort={onAbort}
                />
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  )
}
