import { useEffect } from 'react'
import type { ConfiguredModel, ModelSelection } from '@shared/ai/configuredModels'
import { useAppStore } from '@renderer/stores/useAppStore'

/** Keep chat/expert model selection aligned when only one model is configured. */
export function useAutoSelectConfiguredModel(
  configuredModels: ConfiguredModel[],
  currentSelection: ModelSelection | null,
  onSelect: (entryId: string) => void
): void {
  useEffect(() => {
    if (configuredModels.length === 0) return
    if (useAppStore.getState().settingsOpen) return

    if (configuredModels.length === 1) {
      const next = configuredModels[0]
      const currentEntryId =
        currentSelection && 'entryId' in currentSelection ? currentSelection.entryId : null
      if (!currentEntryId || currentEntryId !== next.id) {
        onSelect(next.id)
      }
    }
  }, [configuredModels, currentSelection, onSelect])
}
