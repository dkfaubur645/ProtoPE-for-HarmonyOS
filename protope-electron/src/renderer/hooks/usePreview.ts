import { useCallback } from 'react'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useEditor } from '@renderer/hooks/useEditor'
import { useIPC } from '@renderer/hooks/useIPC'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'

export function usePreview() {
  const ipc = useIPC()
  const { syncFileContent } = useEditor()

  const previewHtmlFile = useCallback(
    async (filePath: string) => {
      if (!filePath.toLowerCase().endsWith('.html')) return false

      const result = await ipc.readFile(filePath)
      if (!result.success || !result.data) return false

      usePreviewTabsStore.getState().openFile(filePath)
      useAppStore.getState().setPreviewTarget(filePath, '')
      useAppStore.getState().setPreviewViewMode('page')

      const existing = useEditorStore.getState().tabs.find((tab) => pathsEqual(tab.path, filePath))
      if (!existing?.isDirty) {
        syncFileContent(filePath, result.data.content, { activate: true, fromGeneration: true })
      } else {
        useEditorStore.getState().setActiveTab(existing.id)
      }

      usePreviewTabsStore.getState().openFile(filePath)
      useAppStore.getState().setPreviewTarget(filePath, '')
      useAppStore.getState().setPreviewViewMode('page')
      useAppStore.getState().refreshPreview()

      return true
    },
    [ipc, syncFileContent]
  )

  const openPreviewFile = useCallback(
    async (filePath: string) => {
      const kind = usePreviewTabsStore.getState().openFile(filePath)
      if (!kind) return false

      if (kind === 'html') {
        return previewHtmlFile(filePath)
      }

      return true
    },
    [previewHtmlFile]
  )

  return { previewHtmlFile, openPreviewFile }
}
