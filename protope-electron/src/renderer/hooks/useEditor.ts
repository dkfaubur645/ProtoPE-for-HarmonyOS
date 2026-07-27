import { useCallback } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useEditorStore, createTabFromFile } from '@renderer/stores/useEditorStore'
import { useAppStore } from '@renderer/stores/useAppStore'

function isPreviewRelatedFile(path: string): boolean {
  const ext = path.split('.').pop()?.toLowerCase()
  return ext === 'html' || ext === 'css' || ext === 'js'
}

function bumpPreviewIfNeeded(path: string): void {
  if (isPreviewRelatedFile(path)) {
    useAppStore.getState().refreshPreview()
  }
}

export function useEditor() {
  const ipc = useIPC()
  const { openTab, openOrSyncTab, updateTabContent, markTabClean, getActiveTab } = useEditorStore()

  const openFile = useCallback(
    async (filePath: string, options?: { showPanel?: boolean }) => {
      const result = await ipc.readFile(filePath)
      if (!result.success || !result.data) return false

      openTab(createTabFromFile(result.data.path, result.data.content))
      return true
    },
    [ipc, openTab]
  )

  const syncFileContent = useCallback(
    (filePath: string, content: string, options?: { activate?: boolean; fromGeneration?: boolean }) => {
      openOrSyncTab(filePath, content, options)
    },
    [openOrSyncTab]
  )

  const saveActiveFile = useCallback(async () => {
    const tab = getActiveTab()
    if (!tab) return false

    const result = await ipc.writeFile(tab.path, tab.content)
    if (result.success) {
      markTabClean(tab.id)
      bumpPreviewIfNeeded(tab.path)
      return true
    }
    return false
  }, [ipc, getActiveTab, markTabClean])

  const saveFile = useCallback(
    async (tabId: string) => {
      const tab = useEditorStore.getState().tabs.find((t) => t.id === tabId)
      if (!tab) return false

      const result = await ipc.writeFile(tab.path, tab.content)
      if (result.success) {
        markTabClean(tab.id)
        bumpPreviewIfNeeded(tab.path)
        return true
      }
      return false
    },
    [ipc, markTabClean]
  )

  return { openFile, syncFileContent, saveActiveFile, saveFile, updateTabContent, getActiveTab }
}
