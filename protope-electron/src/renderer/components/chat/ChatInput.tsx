import { useRef, useEffect, useState, useCallback, KeyboardEvent, DragEvent } from 'react'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useShortcutStore } from '@renderer/stores/useShortcutStore'
import { matchesAccelerator } from '@shared/shortcuts/utils'
import { usePlatform } from '@renderer/hooks/usePlatform'
import { ChatFileTag } from './ChatFileTag'
import {
  hasExternalFiles,
  getExternalFilePaths,
  filterAllowedUploadPaths
} from '@renderer/components/file-tree/external-drop-utils'
import {
  hasProtopeFileDrag,
  getProtopeFileDragPath,
  isAttachableProjectFile
} from '@renderer/components/file-tree/internal-drag-utils'
import { hasInputContent } from '@renderer/utils/chatInputSegments'
import { isImeComposing } from '@renderer/utils/imeComposition'
import { shouldShowFullscreenInput, resizeChatTextarea } from './chatInputUtils'
import {
  ChatInputExpandButton,
  ChatInputFullscreen,
  ChatInputSendActions
} from './ChatInputFullscreen'
import { ChatModelSelector } from './ChatModelSelector'

interface ChatInputProps {
  onSend: () => void
  onAbort: () => void
  onAttachFile?: (path: string) => Promise<void>
}

export function ChatInput({ onSend, onAbort, onAttachFile }: ChatInputProps) {
  const input = useChatStore((s) => s.input)
  const setInput = useChatStore((s) => s.setInput)
  const attachedFiles = useChatStore((s) => s.attachedFiles)
  const removeAttachedFile = useChatStore((s) => s.removeAttachedFile)
  const removeLastAttachedFile = useChatStore((s) => s.removeLastAttachedFile)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const chatPanelVisible = useAppStore((s) => s.chatPanelVisible)
  const activeViewTab = useAppStore((s) => s.activeViewTab)
  const aiSendShortcut = useShortcutStore((s) => s.shortcuts['ai-send'])
  const { isMac } = usePlatform()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const hasAttachments = attachedFiles.length > 0
  const canSend = hasInputContent(input, attachedFiles)
  const showPlaceholder = !input && !hasAttachments
  const showExpand = shouldShowFullscreenInput(input)

  const resizeTextarea = useCallback(() => {
    const element = textareaRef.current
    if (!element) return
    resizeChatTextarea(element)
  }, [])

  useEffect(() => {
    resizeTextarea()
  }, [input, resizeTextarea])

  useEffect(() => {
    if (!chatPanelVisible || activeViewTab === 'preview') return

    resizeTextarea()
    const raf = window.requestAnimationFrame(resizeTextarea)
    const timer = window.setTimeout(resizeTextarea, 360)

    const element = textareaRef.current
    const container = element?.parentElement
    if (!container || typeof ResizeObserver === 'undefined') {
      return () => {
        window.cancelAnimationFrame(raf)
        window.clearTimeout(timer)
      }
    }

    const observer = new ResizeObserver(() => {
      resizeTextarea()
    })
    observer.observe(container)

    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [chatPanelVisible, activeViewTab, resizeTextarea])

  useEffect(() => {
    if (hasAttachments) {
      textareaRef.current?.focus()
    }
  }, [hasAttachments])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isImeComposing(e)) return
    if (matchesAccelerator(e.nativeEvent, aiSendShortcut, isMac)) {
      e.preventDefault()
      if (!isStreaming && canSend) onSend()
      return
    }

    if (e.key === 'Backspace' && input === '' && hasAttachments) {
      e.preventDefault()
      removeLastAttachedFile()
    }
  }

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    if (!onAttachFile) return

    if (hasProtopeFileDrag(e)) {
      const path = getProtopeFileDragPath(e)
      if (path && isAttachableProjectFile(path)) {
        await onAttachFile(path)
      }
      return
    }

    if (!hasExternalFiles(e)) return

    const paths = filterAllowedUploadPaths(getExternalFilePaths(e))
    for (const path of paths) {
      await onAttachFile(path)
    }
  }

  const handleDragOver = (e: DragEvent) => {
    if (hasProtopeFileDrag(e) || hasExternalFiles(e)) {
      e.preventDefault()
      setIsDragOver(true)
    }
  }

  const tagNodes = attachedFiles.map((file) => (
    <ChatFileTag
      key={file.id}
      file={file}
      compact
      onRemove={isStreaming ? undefined : () => removeAttachedFile(file.id)}
    />
  ))

  return (
    <>
      <div className="p-3 border-t border-border-subtle shrink-0 relative">
        <div
          className={`
            relative rounded-xl border transition-colors
            ${isDragOver ? 'border-accent bg-accent/5' : 'border-border bg-surface'}
          `}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={() => setIsDragOver(false)}
        >
          <div className="flex flex-col min-h-[122px] w-full">
            <textarea
              ref={textareaRef}
              data-chat-input
              value={input}
              disabled={isStreaming}
              placeholder={showPlaceholder ? '描述你想生成的原型页面...' : undefined}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              className="w-full min-h-[74px] px-3 pt-2.5 pb-1 bg-transparent text-[13px] text-foreground
                         placeholder:text-foreground-subtle outline-none resize-none
                         leading-relaxed disabled:opacity-50"
            />

            <div className="flex items-end justify-between gap-2 px-2 pb-2 min-h-[28px]">
              {hasAttachments ? (
                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                  {tagNodes}
                </div>
              ) : (
                <div className="flex-1" />
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                <ChatInputExpandButton
                  visible={showExpand}
                  onClick={() => setFullscreenOpen(true)}
                />
                <ChatModelSelector />
                <ChatInputSendActions
                  isStreaming={isStreaming}
                  canSend={canSend}
                  onSend={onSend}
                  onAbort={onAbort}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ChatInputFullscreen
        open={fullscreenOpen}
        title="全屏输入"
        value={input}
        placeholder="描述你想生成的原型页面..."
        disabled={isStreaming}
        canSend={canSend}
        isStreaming={isStreaming}
        onClose={() => setFullscreenOpen(false)}
        onChange={setInput}
        onKeyDown={handleKeyDown}
        onSend={() => {
          onSend()
          setFullscreenOpen(false)
        }}
        onAbort={onAbort}
        footerStart={
          hasAttachments ? (
            <div className="flex flex-wrap items-center gap-1.5">{tagNodes}</div>
          ) : null
        }
        footerBeforeSend={<ChatModelSelector />}
      />
    </>
  )
}
