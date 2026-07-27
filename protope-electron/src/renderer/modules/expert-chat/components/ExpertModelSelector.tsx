import { memo, useCallback, useMemo } from 'react'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import { useAutoSelectConfiguredModel } from '@renderer/hooks/useAutoSelectConfiguredModel'
import { ConfiguredModelSelector } from '@renderer/components/chat/ConfiguredModelSelector'

export const ExpertModelSelector = memo(function ExpertModelSelector() {
  const modelEntries = useAIConfigStore((s) => s.modelEntries)
  const activeEntryId = useAIConfigStore((s) => s.activeEntryId)
  const getConfiguredModels = useAIConfigStore((s) => s.getConfiguredModels)
  const resolveModelSelection = useAIConfigStore((s) => s.resolveModelSelection)

  const activeConversationId = useExpertChatStore((s) => s.activeConversationId)
  const conversationModelEntryId = useExpertChatStore(
    (s) => s.conversations.find((item) => item.id === s.activeConversationId)?.modelEntryId ?? null
  )
  const conversationModelProvider = useExpertChatStore(
    (s) => s.conversations.find((item) => item.id === s.activeConversationId)?.modelProvider ?? null
  )
  const conversationModelId = useExpertChatStore(
    (s) => s.conversations.find((item) => item.id === s.activeConversationId)?.modelId ?? null
  )
  const pendingModelEntryId = useExpertChatStore((s) => s.pendingModelEntryId)
  const pendingModelProvider = useExpertChatStore((s) => s.pendingModelProvider)
  const pendingModelId = useExpertChatStore((s) => s.pendingModelId)
  const setConversationModel = useExpertChatStore((s) => s.setConversationModel)
  const isStreaming = useExpertChatStore((s) => s.isStreaming)

  const configuredModels = useMemo(
    () => getConfiguredModels(),
    [getConfiguredModels, modelEntries, activeEntryId]
  )

  const selection = useMemo(() => {
    if (conversationModelEntryId) {
      return { entryId: conversationModelEntryId }
    }
    if (conversationModelProvider && conversationModelId) {
      return { provider: conversationModelProvider, modelId: conversationModelId }
    }
    if (pendingModelEntryId) {
      return { entryId: pendingModelEntryId }
    }
    if (pendingModelProvider && pendingModelId) {
      return { provider: pendingModelProvider, modelId: pendingModelId }
    }
    return null
  }, [
    conversationModelEntryId,
    conversationModelProvider,
    conversationModelId,
    pendingModelEntryId,
    pendingModelProvider,
    pendingModelId,
    activeConversationId
  ])

  const handleSelect = useCallback(
    (entryId: string) => {
      setConversationModel(entryId)
    },
    [setConversationModel]
  )

  useAutoSelectConfiguredModel(configuredModels, selection, handleSelect)

  const activeModel = useMemo(
    () => resolveModelSelection(selection),
    [resolveModelSelection, selection]
  )

  const handleAddModel = useCallback(() => {
    useAppStore.getState().setSettingsOpen(true, 'model')
  }, [])

  return (
    <ConfiguredModelSelector
      configuredModels={configuredModels}
      activeModel={activeModel}
      disabled={isStreaming}
      onSelect={handleSelect}
      onAddModel={handleAddModel}
    />
  )
})
