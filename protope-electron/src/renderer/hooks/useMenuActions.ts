import { useEffect, useCallback } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useEditor } from '@renderer/hooks/useEditor'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { randomUUID } from '@renderer/utils/id'
import type { MenuActionEvent } from '@shared/types/menu'
import { useHomeActions } from '@renderer/hooks/useHomeActions'
import { persistProjectWorkspace } from '@renderer/services/project/persistProjectWorkspace'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { refreshPreviewArea } from '@renderer/services/preview/refreshPreviewArea'
import { registerProjectSwitchGuard } from '@renderer/services/project/projectSwitchGuard'
import { saveAllProjectFiles } from '@renderer/services/project/projectSaveAll'
import { PROTOPE_PACKAGE_EXTENSION } from '@shared/constants'

function getProjectNameFromDocumentPath(documentPath: string): string {
  const fileName = documentPath.split(/[/\\]/).pop() ?? documentPath
  return fileName.toLowerCase().endsWith(PROTOPE_PACKAGE_EXTENSION)
    ? fileName.slice(0, -PROTOPE_PACKAGE_EXTENSION.length) || '未命名项目'
    : fileName || '未命名项目'
}

export function useMenuActions() {
  const ipc = useIPC()
  const { saveActiveFile, saveFile } = useEditor()
  const { openProjectFromDocument } = useHomeActions()

  const handleProjectOpened = useCallback(
    async (
      workspacePath: string,
      name: string,
      exportMode?: 'preview' | 'edit' | 'template',
      documentPath?: string | null
    ) => {
      const normalizedMode = exportMode === 'template' ? 'edit' : exportMode
      if (normalizedMode) {
        await openProjectFromDocument(workspacePath, name, normalizedMode, documentPath)
        return
      }

      await openProjectFromDocument(workspacePath, name, 'edit', documentPath)
    },
    [openProjectFromDocument]
  )

  const saveAllFiles = useCallback(async () => {
    if (!getProjectPermissions().canEdit) {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '无法保存',
        message: getProjectPermissions().readOnlyMessage
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    const result = await saveAllProjectFiles()

    if (result.success) {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '已保存',
        message: useAppStore.getState().documentPath ?? '项目已保存'
      })
    } else if (result.error && result.error !== '已取消') {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '保存失败',
        message: result.error
      })
    }

    setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
  }, [])

  useEffect(() => {
    const unregisterSwitchGuard = registerProjectSwitchGuard()
    window.__protopeSaveAll = saveAllProjectFiles
    return () => {
      unregisterSwitchGuard()
      delete window.__protopeSaveAll
    }
  }, [])

  useEffect(() => {
    const handleAction = (event: MenuActionEvent) => {
      switch (event.action) {
        case 'project-opened':
          void handleProjectOpened(
            event.path,
            event.name,
            event.exportMode,
            event.documentPath
          )
          break
        case 'template-added': {
          const message = event.name || '模板已添加到模板管理'
          useAppStore.getState().setDemoToast({
            id: randomUUID(),
            title: '模板已添加',
            message
          })
          setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
          break
        }
        case 'quit-shortcut-hint':
          useAppStore.getState().setDemoToast({
            id: randomUUID(),
            title: '当前项目尚未保存',
            message: '再次按 Command+Q 选择保存或退出'
          })
          setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
          break
        case 'save':
          if (!getProjectPermissions().canEdit) {
            useAppStore.getState().setDemoToast({
              id: randomUUID(),
              title: '无法保存',
              message: getProjectPermissions().readOnlyMessage
            })
            setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
            break
          }
          void (async () => {
            await saveActiveFile()
            await persistProjectWorkspace(ipc, saveFile)
            const result = await ipc.saveProject()
            if (result.success && result.data?.documentPath) {
              useAppStore.getState().setProjectDocument(result.data.documentPath)
              useAppStore.getState().setProjectName(getProjectNameFromDocumentPath(result.data.documentPath))
              useAppStore.getState().setDemoToast({
                id: randomUUID(),
                title: '已保存',
                message: result.data.documentPath
              })
            } else if (result.error && result.error !== '已取消') {
              useAppStore.getState().setDemoToast({
                id: randomUUID(),
                title: '保存失败',
                message: result.error
              })
            } else if (!result.error) {
              useAppStore.getState().setDemoToast({
                id: randomUUID(),
                title: '已保存',
                message: useAppStore.getState().documentPath ?? '项目已保存'
              })
            }
            setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
          })()
          break
        case 'save-all':
          void saveAllFiles()
          break
        case 'export': {
          const rootPath = useFileTreeStore.getState().rootPath
          if (!rootPath) {
            useAppStore.getState().setDemoToast({
              id: randomUUID(),
              title: '无法导出',
              message: '请先打开一个项目'
            })
            setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
            break
          }
          if (!getProjectPermissions().canEdit) {
            useAppStore.getState().setDemoToast({
              id: randomUUID(),
              title: '无法导出',
              message: getProjectPermissions().readOnlyMessage
            })
            setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
            break
          }
          useAppStore.getState().setExportDialogOpen(true)
          break
        }
        case 'toggle-sidebar':
          useAppStore.getState().toggleSidebar()
          break
        case 'toggle-chat':
          useAppStore.getState().toggleChatPanel()
          break
        case 'toggle-editor':
          useAppStore.getState().toggleEditorPanel()
          break
        case 'refresh-preview':
          refreshPreviewArea()
          break
        case 'open-settings':
          useAppStore.getState().setSettingsOpen(true, event.section ?? 'general')
          break
      }
    }

    return ipc.onMenuAction(handleAction)
  }, [ipc, handleProjectOpened, saveActiveFile, saveAllFiles, saveFile])
}
