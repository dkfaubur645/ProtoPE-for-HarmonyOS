import { abortGenerationSession } from '@renderer/services/ai/aiChatStream'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { useWritePermissionStore } from '@renderer/stores/useWritePermissionStore'

export function resetWorkspaceState(): void {
  if (useChatStore.getState().isStreaming) {
    abortGenerationSession()
  }

  useWritePermissionStore.getState().clearPending()
  useChatStore.getState().clearProjectHistory()
  useEditorStore.getState().resetAllTabs()
  usePreviewTabsStore.getState().reset()
  useRequirementsStore.getState().clearProjectRequirements()
  useFileTreeStore.getState().reset()
  useAppStore.getState().resetProjectSession()
  useAppStore.getState().setPreviewTarget(null, '')
}
