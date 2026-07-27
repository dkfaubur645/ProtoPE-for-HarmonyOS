import { useCallback, useEffect } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useWebSearchConfigStore } from '@renderer/stores/useWebSearchConfigStore'
import { getAIClient } from '@renderer/services/ai/AIClient'
import { buildExpertSystemPrompt } from '@shared/ai/expertPrompts'
import { buildConversationTitle } from '@shared/expert/conversationText'
import { formatQuotedMessage } from '@shared/expert/messageQuote'
import { getProviderConfig } from '@shared/ai/providers'
import {
  formatSearchContextForLLM,
  formatSearchSourcesDetail,
  getSearchStepLabel
} from '@shared/webSearch/formatSearchContext'
import type { WebSearchResult } from '@shared/types/webSearch'
import {
  abortExpertGeneration,
  ensureExpertChatStream
} from '@renderer/services/expert/expertChatStream'
import { registerAISendHandler } from '@renderer/services/shortcuts/shortcutActions'
import { randomUUID } from '@renderer/utils/id'

export function useExpertChat() {
  const ipc = useIPC()

  useEffect(() => {
    ensureExpertChatStream()
  }, [])

  const sendMessage = useCallback(async () => {
    const {
      input,
      quotedText,
      isStreaming,
      activeConversationId,
      pendingExpertId,
      pendingModelProvider,
      pendingModelId,
      pendingModelEntryId,
      webSearchEnabled,
      clearInput,
      setStreaming,
      createConversation,
      addMessageToActive,
      patchActiveMessage,
      getActiveMessages,
      getActiveConversation,
      getSelectedModelSelection
    } = useExpertChatStore.getState()

    const trimmed = input.trim()
    if (isStreaming || !trimmed) return

    const messageContent = formatQuotedMessage(quotedText, trimmed)

    const aiConfig = useAIConfigStore.getState()
    const selection = getSelectedModelSelection()
    const resolvedModel = aiConfig.resolveModelSelection(selection)

    if (!resolvedModel) {
      useAppStore.getState().setSettingsOpen(true, 'model')
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '需要配置模型',
        message: '请先在设置中配置至少一个可用模型'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    const { provider, model, apiKey, baseURL } = resolvedModel
    const providerLabel = getProviderConfig(provider).label

    if (provider !== 'ollama' && provider !== 'custom' && !apiKey.trim()) {
      useAppStore.getState().setSettingsOpen(true, 'model')
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '需要 API Key',
        message: `请先在设置中配置 ${providerLabel} 的 API Key`
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    if (!model.trim()) {
      useAppStore.getState().setSettingsOpen(true, 'model')
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '需要模型 ID',
        message: `请先在设置中配置 ${providerLabel} 的模型 ID`
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    if (webSearchEnabled && !useWebSearchConfigStore.getState().isConfigured()) {
      useAppStore.getState().setSettingsOpen(true, 'webSearch')
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '需要配置联网搜索',
        message: '请先在设置中配置联网搜索 API Key'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    let conversationId = activeConversationId
    if (!conversationId) {
      const conversation = {
        id: randomUUID(),
        title: buildConversationTitle(trimmed),
        expertId: pendingExpertId,
        modelEntryId: pendingModelEntryId ?? resolvedModel.id,
        modelProvider: pendingModelProvider ?? provider,
        modelId: pendingModelId ?? model,
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [] as ReturnType<typeof getActiveMessages>
      }
      createConversation(conversation)
      conversationId = conversation.id
    }

    const conversation = useExpertChatStore.getState().getActiveConversation()
    const expert = useExpertConfigStore.getState().getExpertById(conversation?.expertId)
    const requestId = randomUUID()

    const userMsg = {
      id: randomUUID(),
      role: 'user' as const,
      kind: 'message' as const,
      content: messageContent,
      timestamp: Date.now()
    }
    addMessageToActive(userMsg)

    let finalUserMessage = messageContent
    let searchResults: WebSearchResult[] | undefined

    if (webSearchEnabled) {
      const { provider, apiKey, resultCount } = useWebSearchConfigStore.getState()
      const stepId = randomUUID()

      addMessageToActive({
        id: stepId,
        role: 'assistant',
        kind: 'step',
        content: '',
        timestamp: Date.now(),
        step: { label: '正在联网搜索…', detail: '', status: 'running' }
      })

      const searchRes = await ipc.searchWeb({
        provider,
        apiKey: apiKey.trim(),
        query: trimmed,
        count: resultCount
      })

      if (searchRes.success && searchRes.data) {
        const { results } = searchRes.data
        searchResults = results
        patchActiveMessage(stepId, {
          step: {
            label: getSearchStepLabel(results.length),
            detail: formatSearchSourcesDetail(results),
            status: 'completed'
          }
        })
        finalUserMessage = formatSearchContextForLLM(messageContent, results)
      } else {
        patchActiveMessage(stepId, {
          step: {
            label: getSearchStepLabel(0, true),
            detail: searchRes.error ?? '',
            status: 'failed'
          }
        })
      }
    }

    const assistantMsg = {
      id: randomUUID(),
      role: 'assistant' as const,
      kind: 'message' as const,
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
      ...(searchResults && searchResults.length > 0 ? { searchSources: searchResults } : {})
    }
    addMessageToActive(assistantMsg)

    clearInput()
    setStreaming(true, requestId)

    const history = getActiveMessages()
      .filter(
        (message) =>
          (message.role === 'user' || message.role === 'assistant') &&
          message.kind !== 'step' &&
          message.kind !== 'thinking' &&
          message.id !== assistantMsg.id
      )
      .slice(0, -1)
      .map((message) => ({
        role: message.role as 'user' | 'assistant',
        content: message.content
      }))

    await getAIClient(window.protope).startChat({
      requestId,
      provider,
      model,
      apiKey,
      baseURL,
      userMessage: finalUserMessage,
      history,
      attachedFiles: [],
      chatMode: 'expert',
      systemPromptOverride: buildExpertSystemPrompt(expert)
    })
  }, [ipc])

  useEffect(() => {
    return registerAISendHandler(() => {
      void sendMessage()
    })
  }, [sendMessage])

  const abortGeneration = useCallback(() => {
    abortExpertGeneration()
  }, [])

  return { sendMessage, abortGeneration }
}
