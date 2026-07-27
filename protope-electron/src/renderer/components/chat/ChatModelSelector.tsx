import { memo, useCallback, useMemo } from 'react'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useAutoSelectConfiguredModel } from '@renderer/hooks/useAutoSelectConfiguredModel'
import { ConfiguredModelSelector } from './ConfiguredModelSelector'

export const ChatModelSelector = memo(function ChatModelSelector() {
  const modelEntries = useAIConfigStore((s) => s.modelEntries)
  const activeEntryId = useAIConfigStore((s) => s.activeEntryId)
  const getConfiguredModels = useAIConfigStore((s) => s.getConfiguredModels)
  const setActiveEntry = useAIConfigStore((s) => s.setActiveEntry)
  const resolveModelSelection = useAIConfigStore((s) => s.resolveModelSelection)
  const isStreaming = useChatStore((s) => s.isStreaming)

  const configuredModels = useMemo(
    () => getConfiguredModels(),
    [getConfiguredModels, modelEntries, activeEntryId]
  )

  const currentSelection = useMemo(
    () => (activeEntryId ? { entryId: activeEntryId } : null),
    [activeEntryId]
  )

  const handleSelect = useCallback(
    (entryId: string) => {
      setActiveEntry(entryId)
    },
    [setActiveEntry]
  )

  useAutoSelectConfiguredModel(configuredModels, currentSelection, handleSelect)

  const activeModel = useMemo(
    () => resolveModelSelection(currentSelection),
    [resolveModelSelection, currentSelection]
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
