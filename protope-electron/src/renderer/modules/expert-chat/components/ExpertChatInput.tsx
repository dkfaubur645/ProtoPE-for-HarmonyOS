import {
  useRef,
  useEffect,
  useState,
  useCallback,
  KeyboardEvent,
  ChangeEvent
} from 'react'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useShortcutStore } from '@renderer/stores/useShortcutStore'
import { matchesAccelerator } from '@shared/shortcuts/utils'
import { usePlatform } from '@renderer/hooks/usePlatform'
import { ExpertMentionPopover } from './ExpertMentionPopover'
import { shouldShowFullscreenInput, resizeChatTextarea } from '@renderer/components/chat/chatInputUtils'
import {
  ChatInputExpandButton,
  ChatInputFullscreen,
  ChatInputSendActions
} from '@renderer/components/chat/ChatInputFullscreen'
import { ExpertModelSelector } from './ExpertModelSelector'
import { WebSearchToggle } from './WebSearchToggle'
import { isImeComposing } from '@renderer/utils/imeComposition'

interface ExpertChatInputProps {
  onSend: () => void
  onAbort: () => void
  centered?: boolean
}

interface MentionState {
  open: boolean
  start: number
  filter: string
  selectedIndex: number
}

const CLOSED_MENTION: MentionState = {
  open: false,
  start: -1,
  filter: '',
  selectedIndex: 0
}

function detectMention(value: string, cursor: number): MentionState {
  const before = value.slice(0, cursor)
  const match = before.match(/@([^\s@]*)$/)
  if (!match) return CLOSED_MENTION
  return {
    open: true,
    start: before.length - match[0].length,
    filter: match[1] ?? '',
    selectedIndex: 0
  }
}

export function ExpertChatInput({ onSend, onAbort, centered = false }: ExpertChatInputProps) {
  const input = useExpertChatStore((s) => s.input)
  const setInput = useExpertChatStore((s) => s.setInput)
  const quotedText = useExpertChatStore((s) => s.quotedText)
  const clearQuote = useExpertChatStore((s) => s.clearQuote)
  const isStreaming = useExpertChatStore((s) => s.isStreaming)
  const activeConversationId = useExpertChatStore((s) => s.activeConversationId)
  const setConversationExpert = useExpertChatStore((s) => s.setConversationExpert)
  const experts = useExpertConfigStore((s) => s.experts)
  const aiSendShortcut = useShortcutStore((s) => s.shortcuts['ai-send'])
  const { isMac } = usePlatform()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [mention, setMention] = useState<MentionState>(CLOSED_MENTION)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const canSend = Boolean(input.trim())
  const showPlaceholder = !input
  const showExpand = shouldShowFullscreenInput(input)

  const filteredExperts = experts.filter((expert) =>
    expert.name.toLowerCase().includes(mention.filter.toLowerCase())
  )

  const resizeTextarea = useCallback(() => {
    const element = textareaRef.current
    if (!element) return
    resizeChatTextarea(element)
  }, [])

  useEffect(() => {
    resizeTextarea()
  }, [input, resizeTextarea])

  useEffect(() => {
    if (centered) {
      textareaRef.current?.focus()
    }
  }, [centered, activeConversationId])

  const applyExpertSelection = (expert: (typeof experts)[number]) => {
    const activeElement = document.activeElement
    const element =
      activeElement instanceof HTMLTextAreaElement &&
      (activeElement.dataset.chatInput !== undefined ||
        activeElement.dataset.chatInputFullscreen !== undefined)
        ? activeElement
        : textareaRef.current
    if (!element || mention.start < 0) return

    const before = input.slice(0, mention.start)
    const after = input.slice(element.selectionStart)
    const nextValue = `${before}@${expert.name} ${after}`
    setInput(nextValue)
    setConversationExpert(activeConversationId, expert.id)
    setMention(CLOSED_MENTION)

    requestAnimationFrame(() => {
      const cursor = before.length + expert.name.length + 2
      element.focus()
      element.setSelectionRange(cursor, cursor)
      resizeTextarea()
    })
  }

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value
    setInput(nextValue)
    setMention(detectMention(nextValue, e.target.selectionStart))
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isImeComposing(e)) return
    if (mention.open && filteredExperts.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setMention((state) => ({
          ...state,
          selectedIndex: (state.selectedIndex + 1) % filteredExperts.length
        }))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setMention((state) => ({
          ...state,
          selectedIndex:
            (state.selectedIndex - 1 + filteredExperts.length) % filteredExperts.length
        }))
        return
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        applyExpertSelection(filteredExperts[mention.selectedIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setMention(CLOSED_MENTION)
        return
      }
    }

    if (matchesAccelerator(e.nativeEvent, aiSendShortcut, isMac)) {
      e.preventDefault()
      if (!isStreaming && canSend) onSend()
    }
  }


  return (
    <>
      {quotedText ? (
        <div className="mb-2 flex items-start gap-2 rounded-lg border border-accent/20 bg-accent/5 px-3 py-2">
          <span className="shrink-0 text-[10px] font-medium text-accent pt-0.5">引用</span>
          <p className="flex-1 min-w-0 text-[11px] text-foreground-muted leading-relaxed whitespace-pre-wrap line-clamp-4">
            {quotedText}
          </p>
          <button
            type="button"
            aria-label="移除引用"
            title="移除引用"
            onClick={clearQuote}
            className="shrink-0 p-0.5 rounded text-foreground-subtle hover:text-foreground hover:bg-surface transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}

      <div className="relative w-full">
        <div
          className={`relative rounded-xl border transition-colors border-border bg-surface ${
            centered ? 'shadow-soft' : ''
          }`}
        >
          <ExpertMentionPopover
            open={mention.open && !fullscreenOpen}
            experts={experts}
            filter={mention.filter}
            selectedIndex={mention.selectedIndex}
            anchorRect={textareaRef.current?.getBoundingClientRect() ?? null}
            onSelect={(expert) => applyExpertSelection(expert)}
            onOpenSettings={() => useAppStore.getState().setSettingsOpen(true, 'experts')}
          />

          <div className="flex flex-col min-h-[122px] w-full">
            <textarea
              ref={textareaRef}
              data-chat-input
              value={input}
              disabled={isStreaming}
              placeholder={showPlaceholder ? '输入 @ 选择专家，或直接描述你的问题…' : undefined}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onClick={(e) =>
                setMention(detectMention(input, e.currentTarget.selectionStart))
              }
              rows={1}
              className="w-full min-h-[74px] px-3 pt-2.5 pb-1 bg-transparent text-[13px] text-foreground
                         placeholder:text-foreground-subtle outline-none resize-none
                         leading-relaxed disabled:opacity-50"
            />

            <div className="flex items-end justify-between gap-2 px-2 pb-2 min-h-[28px]">
              <div className="flex-1" />
              <div className="flex items-center gap-1.5 shrink-0">
                <ExpertModelSelector />
                <WebSearchToggle disabled={isStreaming} />
                <ChatInputExpandButton
                  visible={showExpand}
                  onClick={() => setFullscreenOpen(true)}
                />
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
        placeholder="输入 @ 选择专家，或直接描述你的问题…"
        disabled={isStreaming}
        canSend={canSend}
        isStreaming={isStreaming}
        onClose={() => setFullscreenOpen(false)}
        onChange={(value) => {
          setInput(value)
          const element = document.activeElement
          const cursor =
            element instanceof HTMLTextAreaElement &&
            element.dataset.chatInputFullscreen !== undefined
              ? element.selectionStart
              : value.length
          setMention(detectMention(value, cursor))
        }}
        onKeyDown={handleKeyDown}
        onSend={() => {
          onSend()
          setFullscreenOpen(false)
        }}
        onAbort={onAbort}
        footerBeforeSend={
          <>
            <ExpertModelSelector />
            <WebSearchToggle disabled={isStreaming} />
          </>
        }
        renderOverlay={(fullscreenTextareaRef) => (
          <ExpertMentionPopover
            open={mention.open}
            experts={experts}
            filter={mention.filter}
            selectedIndex={mention.selectedIndex}
            anchorRect={fullscreenTextareaRef.current?.getBoundingClientRect() ?? null}
            onSelect={(expert) => applyExpertSelection(expert)}
            onOpenSettings={() => useAppStore.getState().setSettingsOpen(true, 'experts')}
          />
        )}
      />
    </>
  )
}
