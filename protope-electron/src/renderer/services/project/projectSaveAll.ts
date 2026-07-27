import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { createIPCClient } from '@renderer/services/ipc/IPCClient'
import { persistProjectWorkspace } from '@renderer/services/project/persistProjectWorkspace'
import { useAppStore } from '@renderer/stores/useAppStore'
import { PROTOPE_PACKAGE_EXTENSION } from '@shared/constants'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import type { ProjectSaveAllResult } from '@shared/types/project'

function getProjectNameFromDocumentPath(documentPath: string): string {
  const fileName = documentPath.split(/[/\\]/).pop() ?? documentPath
  return fileName.toLowerCase().endsWith(PROTOPE_PACKAGE_EXTENSION)
    ? fileName.slice(0, -PROTOPE_PACKAGE_EXTENSION.length) || '未命名项目'
    : fileName || '未命名项目'
}

function bumpPreviewIfNeeded(path: string): void {
  const ext = path.split('.').pop()?.toLowerCase()
  if (ext === 'html' || ext === 'css' || ext === 'js') {
    useAppStore.getState().refreshPreview()
  }
}

async function saveEditorTab(tabId: string): Promise<boolean> {
  const ipc = createIPCClient(window.protope)
  const tab = useEditorStore.getState().tabs.find((entry) => entry.id === tabId)
  if (!tab) return false

  const result = await ipc.writeFile(tab.path, tab.content)
  if (!result.success) return false

  useEditorStore.getState().markTabClean(tab.id)
  bumpPreviewIfNeeded(tab.path)
  return true
}

export async function saveAllProjectFiles(): Promise<ProjectSaveAllResult> {
  if (!getProjectPermissions().canEdit) {
    return { success: false, error: getProjectPermissions().readOnlyMessage }
  }

  const ipc = createIPCClient(window.protope)
  await persistProjectWorkspace(ipc, saveEditorTab)
  const result = await ipc.saveProject()

  if (result.success && result.data?.documentPath) {
    useAppStore.getState().setProjectDocument(result.data.documentPath)
    useAppStore.getState().setProjectName(getProjectNameFromDocumentPath(result.data.documentPath))
    return { success: true }
  }

  if (result.error === '已取消') {
    return { success: false, error: '已取消' }
  }

  if (result.error) {
    return { success: false, error: result.error }
  }

  return { success: true }
}
