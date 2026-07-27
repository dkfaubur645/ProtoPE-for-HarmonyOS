import { getAIClient } from '@renderer/services/ai/AIClient'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { formatAIStreamError } from '@renderer/utils/formatAIStreamError'
import { notifyUser } from '@renderer/services/notification/notifyUser'
import { stripWebSearchArtifacts } from '@shared/webSearch/sanitizeWebSearchArtifacts'
import { randomUUID } from '@renderer/utils/id'
import { throttle } from '@renderer/utils/throttle'

let streamAttached = false
let thinkingId: string | null = null
let localThinkingBuffer = ''

const THINKING_UPDATE_MS = 400

function resetThinkingState(): void {
  thinkingId = null
  localThinkingBuffer = ''
}

function getStreamingAssistantMessage() {
  const messages = useExpertChatStore.getState().getActiveMessages()
  return [...messages]
    .reverse()
    .find(
      (message) =>
        message.isStreaming && message.kind !== 'thinking' && message.role === 'assistant'
    )
}

function flushThinkingToUI() {
  const assistantMessage = getStreamingAssistantMessage()
  if (!assistantMessage) return

  const { insertMessageBeforeActive, updateActiveMessage } = useExpertChatStore.getState()

  if (!thinkingId) {
    thinkingId = randomUUID()
    insertMessageBeforeActive(assistantMessage.id, {
      id: thinkingId,
      role: 'assistant',
      kind: 'thinking',
      content: localThinkingBuffer,
      timestamp: Date.now(),
      isStreaming: true
    })
    return
  }

  updateActiveMessage(thinkingId, localThinkingBuffer, true)
}

const scheduleThinkingUiUpdate = throttle(flushThinkingToUI, THINKING_UPDATE_MS)

function appendThinking(chunk: string) {
  localThinkingBuffer += chunk
  scheduleThinkingUiUpdate()
}

function finishThinkingStream() {
  if (!thinkingId) return
  flushThinkingToUI()
  const { updateActiveMessage } = useExpertChatStore.getState()
  const messages = useExpertChatStore.getState().getActiveMessages()
  const current = messages.find((message) => message.id === thinkingId)
  if (current?.isStreaming) {
    updateActiveMessage(thinkingId, localThinkingBuffer || current.content, false)
  }
}

export function ensureExpertChatStream(): void {
  if (streamAttached) return
  streamAttached = true

  const client = getAIClient(window.protope)

  client.onChunk((event) => {
    const { currentRequestId, updateActiveMessage } = useExpertChatStore.getState()
    if (event.requestId !== currentRequestId) return

    if (event.thinking) {
      appendThinking(event.thinking)
    }

    if (event.content) {
      finishThinkingStream()

      const streamingMessage = getStreamingAssistantMessage()
      if (!streamingMessage) return

      const nextContent = stripWebSearchArtifacts(`${streamingMessage.content}${event.content ?? ''}`)
      updateActiveMessage(streamingMessage.id, nextContent, true)
    }
  })

  client.onEnd((event) => {
    const { currentRequestId, updateActiveMessage, setStreaming } = useExpertChatStore.getState()
    if (event.requestId !== currentRequestId) return

    if (event.fullThinking && !localThinkingBuffer) {
      appendThinking(event.fullThinking)
    }
    finishThinkingStream()
    resetThinkingState()

    const streamingMessage = getStreamingAssistantMessage()
    if (streamingMessage) {
      updateActiveMessage(
        streamingMessage.id,
        stripWebSearchArtifacts(event.fullContent || streamingMessage.content),
        false
      )
      const preview = stripWebSearchArtifacts(event.fullContent || streamingMessage.content || '')
        .trim()
        .slice(0, 120)
      notifyUser('专家回复已完成', preview || '查看专家对话窗口')
    }
    setStreaming(false, null)
  })

  client.onError((event) => {
    const { currentRequestId, updateActiveMessage, setStreaming } = useExpertChatStore.getState()
    if (event.requestId !== currentRequestId) return

    finishThinkingStream()
    resetThinkingState()

    const streamingMessage = getStreamingAssistantMessage()
    if (streamingMessage) {
      updateActiveMessage(streamingMessage.id, formatAIStreamError(event.error), false)
    }
    setStreaming(false, null)
  })
}

export function abortExpertGeneration(): void {
  const { currentRequestId, setStreaming } = useExpertChatStore.getState()
  if (!currentRequestId) return
  getAIClient(window.protope).abortChat(currentRequestId)
  setStreaming(false, null)
  finishThinkingStream()
  resetThinkingState()

  const streamingMessage = getStreamingAssistantMessage()
  if (streamingMessage) {
    useExpertChatStore
      .getState()
      .updateActiveMessage(streamingMessage.id, streamingMessage.content || '（已停止生成）', false)
  }
}
