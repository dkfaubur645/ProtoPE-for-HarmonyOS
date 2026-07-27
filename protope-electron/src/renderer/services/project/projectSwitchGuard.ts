import { useChatStore } from '@renderer/stores/useChatStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import type { ProjectPrepareSwitchResult } from '@shared/types/project'

export function inspectProjectSwitchState(): ProjectPrepareSwitchResult {
  const hasProject = Boolean(useFileTreeStore.getState().rootPath)
  const hasDirtyTabs = useEditorStore.getState().tabs.some((tab) => tab.isDirty)
  const hasUnsavedDocument = hasProject && !useAppStore.getState().documentPath

  return {
    hasProject,
    hasUnsaved: hasDirtyTabs || hasUnsavedDocument,
    isStreaming: useChatStore.getState().isStreaming
  }
}

export function registerProjectSwitchGuard(): () => void {
  window.__protopePrepareSwitch = inspectProjectSwitchState
  return () => {
    delete window.__protopePrepareSwitch
  }
}

declare global {
  interface Window {
    __protopePrepareSwitch?: () => ProjectPrepareSwitchResult
    __protopeSaveAll?: () => Promise<{ success: boolean; error?: string }>
  }
}
