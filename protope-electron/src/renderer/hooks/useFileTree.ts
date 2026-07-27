import { useCallback } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore, type ViewTab } from '@renderer/stores/useAppStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { DEFAULT_HTML_TEMPLATE } from '@shared/constants'
import {
  collectSiblingNames,
  joinPath,
  uniqueName,
  getParentPath,
  resolveUniqueDestinationPath,
  pathsEqual
} from '@renderer/components/file-tree/tree-utils'
import type { DropPosition } from '@shared/types/file-tree'
import { canDrop, resolveMoveDestination, ROOT_DROP_ID } from '@renderer/components/file-tree/dnd-utils'
import {
  filterAllowedUploadPaths,
  getBaseName,
  isAllowedUploadFile
} from '@renderer/components/file-tree/external-drop-utils'
import { findDefaultHtmlPath } from '@shared/preview/findDefaultHtmlPath'
import { restoreProjectChatHistory } from '@renderer/services/chat/chatHistory'
import {
  collectHtmlFilePaths,
  buildDisplayNamesFromContents
} from '@renderer/services/file-tree/htmlDisplayNames'
import type { FileTreeNode } from '@shared/types/file-tree'

function showFileTreeToast(title: string, message: string): void {
  useAppStore.getState().setDemoToast({
    id: String(Date.now()),
    title,
    message
  })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 3500)
}

export function useFileTree() {
  const ipc = useIPC()
  const store = useFileTreeStore()

  const refreshHtmlDisplayNames = useCallback(
    async (nodes: FileTreeNode[]) => {
      const paths = collectHtmlFilePaths(nodes)
      if (paths.length === 0) {
        store.setHtmlDisplayNames({})
        return
      }

      const entries: Array<{ path: string; content: string }> = []
      for (const filePath of paths) {
        const result = await ipc.readFile(filePath)
        if (result.success && result.data?.content != null) {
          entries.push({ path: filePath, content: result.data.content })
        }
      }
      store.setHtmlDisplayNames(buildDisplayNamesFromContents(entries))
    },
    [ipc, store]
  )

  const refreshTree = useCallback(async () => {
    const { rootPath, dragState } = useFileTreeStore.getState()
    if (!rootPath) return

    if (dragState) {
      store.setPendingTreeRefresh(true)
      return
    }

    store.setPendingTreeRefresh(false)
    store.setLoading(true)
    const result = await ipc.listTree(rootPath)
    store.setLoading(false)

    if (result.success && result.data) {
      store.setTree(result.data.root, result.data.nodes)
      void refreshHtmlDisplayNames(result.data.nodes)
    } else {
      store.setError(result.error ?? 'Failed to load tree')
    }
  }, [ipc, store, refreshHtmlDisplayNames])

  const flushPendingTreeRefresh = useCallback(async () => {
    if (!useFileTreeStore.getState().pendingTreeRefresh) return
    await refreshTree()
  }, [refreshTree])

  const openProject = useCallback(
    async (rootPath: string, options?: { initialTab?: ViewTab }) => {
      store.setLoading(true)
      const result = await ipc.listTree(rootPath)
      store.setLoading(false)

      if (result.success && result.data) {
        store.setTree(result.data.root, result.data.nodes)
        void refreshHtmlDisplayNames(result.data.nodes)
        await restoreProjectChatHistory(ipc, result.data.root)
        useAppStore.getState().enterWorkspace()

        const initialTab = options?.initialTab ?? 'create'
        const defaultHtmlPath = findDefaultHtmlPath(result.data.nodes)
        if (defaultHtmlPath) {
          useAppStore.getState().setPreviewTarget(defaultHtmlPath, '')
          usePreviewTabsStore.getState().openFile(defaultHtmlPath)
          useAppStore.getState().setActiveViewTab(initialTab)
          useAppStore.getState().refreshPreview()
        } else if (options?.initialTab) {
          useAppStore.getState().setActiveViewTab(options.initialTab)
        }
      } else {
        store.setError(result.error ?? 'Failed to open project')
      }
    },
    [ipc, store, refreshHtmlDisplayNames]
  )

  const createHtmlFile = useCallback(
    async (parentPath: string) => {
      const { tree, rootPath } = useFileTreeStore.getState()
      if (!rootPath) return

      const names = collectSiblingNames(tree, parentPath, rootPath)
      const fileName = uniqueName('未命名.html', names)
      const filePath = joinPath(parentPath, fileName)

      const result = await ipc.createFile({ path: filePath, content: DEFAULT_HTML_TEMPLATE })
      if (result.success) {
        store.expandPath(parentPath)
        await refreshTree()
        store.setSelectedPath(filePath)
        store.setRenamingPath(filePath)
      } else {
        showFileTreeToast('创建失败', result.error ?? '无法创建 HTML 文件')
      }
    },
    [ipc, store, refreshTree]
  )

  const createFolder = useCallback(
    async (parentPath: string) => {
      const { tree, rootPath } = useFileTreeStore.getState()
      if (!rootPath) return

      const names = collectSiblingNames(tree, parentPath, rootPath)
      const folderName = uniqueName('未命名文件夹', names)
      const dirPath = joinPath(parentPath, folderName)

      const result = await ipc.createDirectory(dirPath)
      if (result.success) {
        await refreshTree()
        store.expandPath(parentPath)
        store.expandPath(dirPath)
        store.setSelectedPath(dirPath)
        store.setRenamingPath(dirPath)
      } else {
        showFileTreeToast('创建失败', result.error ?? '无法创建文件夹')
      }
    },
    [ipc, store, refreshTree]
  )

  const uploadFiles = useCallback(
    async (targetDir: string) => {
      const { rootPath } = useFileTreeStore.getState()
      if (!rootPath) return

      const result = await ipc.openUploadFiles()
      if (!result.success) {
        if (result.error && result.error !== 'Cancelled') {
          showFileTreeToast('上传失败', result.error)
        }
        return
      }
      if (!result.data || result.data.length === 0) return

      let uploaded = 0
      for (const sourcePath of result.data) {
        if (!isAllowedUploadFile(sourcePath)) continue

        const { tree: currentTree } = useFileTreeStore.getState()
        const baseName = getBaseName(sourcePath)
        const names = collectSiblingNames(currentTree, targetDir, rootPath)
        const fileName = uniqueName(baseName, names)
        const destPath = joinPath(targetDir, fileName)

        const copyResult = await ipc.copyPath({ sourcePath, destinationPath: destPath })
        if (copyResult.success) uploaded++
      }

      if (uploaded > 0) {
        store.expandPath(targetDir)
        await refreshTree()
        showFileTreeToast('上传成功', `已导入 ${uploaded} 个文件`)
      } else {
        showFileTreeToast('上传失败', '没有可导入的支持格式文件')
      }
    },
    [ipc, store, refreshTree]
  )

  const deleteItem = useCallback(
    async (targetPath: string) => {
      const result = await ipc.deletePath(targetPath)
      if (result.success) {
        if (useFileTreeStore.getState().selectedPath === targetPath) {
          store.setSelectedPath(null)
        }
        await refreshTree()
      } else {
        showFileTreeToast('删除失败', result.error ?? '无法删除')
      }
    },
    [ipc, store, refreshTree]
  )

  const renameItem = useCallback(
    async (oldPath: string, newName: string) => {
      const trimmed = newName.trim()
      if (!trimmed || trimmed.includes('/') || trimmed.includes('\\')) return

      const parentDir = getParentPath(oldPath)
      const newPath = joinPath(parentDir, trimmed)

      if (pathsEqual(newPath, oldPath)) {
        store.setRenamingPath(null)
        return
      }

      const result = await ipc.renamePath({ oldPath, newPath })
      if (result.success) {
        store.setRenamingPath(null)
        store.setSelectedPath(newPath)
        await refreshTree()
      } else {
        showFileTreeToast('重命名失败', result.error ?? '无法重命名')
      }
    },
    [ipc, store, refreshTree]
  )

  const moveItem = useCallback(
    async (
      sourcePath: string,
      overPath: string,
      overType: 'file' | 'directory',
      position: DropPosition
    ) => {
      const { tree, rootPath } = useFileTreeStore.getState()
      if (!rootPath) return

      let destinationPath = resolveMoveDestination(
        sourcePath,
        overPath,
        overType,
        position,
        rootPath
      )

      destinationPath = resolveUniqueDestinationPath(
        destinationPath,
        sourcePath,
        tree,
        rootPath
      )

      if (!canDrop(sourcePath, destinationPath)) return
      if (pathsEqual(sourcePath, destinationPath)) return

      const result = await ipc.movePath({ sourcePath, destinationPath })
      if (result.success) {
        const parent = getParentPath(destinationPath)
        store.expandPath(parent)
        if (overType === 'directory' && position === 'inside') {
          store.expandPath(overPath)
        }
        await refreshTree()
        store.setSelectedPath(destinationPath)
      } else {
        showFileTreeToast('移动失败', result.error ?? '无法移动文件')
      }
    },
    [ipc, store, refreshTree]
  )

  const moveItemToRoot = useCallback(
    async (sourcePath: string) => {
      await moveItem(sourcePath, ROOT_DROP_ID, 'directory', 'inside')
    },
    [moveItem]
  )

  const getContextTargetDir = useCallback((): string | null => {
    const { contextMenu, rootPath } = useFileTreeStore.getState()
    if (!rootPath) return null
    if (!contextMenu) return rootPath

    if (contextMenu.targetType === 'directory' || contextMenu.targetType === 'root') {
      return contextMenu.targetType === 'root' ? rootPath : contextMenu.targetPath
    }

    return getParentPath(contextMenu.targetPath)
  }, [])

  const importExternalPaths = useCallback(
    async (sourcePaths: string[], targetDir: string) => {
      const { rootPath } = useFileTreeStore.getState()
      if (!rootPath || sourcePaths.length === 0) return 0

      let imported = 0

      for (const sourcePath of sourcePaths) {
        const { tree } = useFileTreeStore.getState()
        const statResult = await ipc.statPath(sourcePath)
        if (!statResult.success || !statResult.data) continue

        const baseName = getBaseName(sourcePath)
        const names = collectSiblingNames(tree, targetDir, rootPath)
        const entryName = uniqueName(baseName, names)
        const destPath = joinPath(targetDir, entryName)

        if (statResult.data.isDirectory) {
          const copyResult = await ipc.copyPath({ sourcePath, destinationPath: destPath })
          if (copyResult.success) imported++
          continue
        }

        if (!isAllowedUploadFile(sourcePath)) continue

        const copyResult = await ipc.copyPath({ sourcePath, destinationPath: destPath })
        if (copyResult.success) imported++
      }

      if (imported > 0) {
        store.expandPath(targetDir)
        await refreshTree()
        showFileTreeToast('导入成功', `已导入 ${imported} 项`)
      }

      return imported
    },
    [ipc, store, refreshTree]
  )

  const resolveExternalDropTarget = useCallback(
    (itemPath: string, itemType: 'file' | 'directory'): string => {
      if (itemType === 'directory') return itemPath
      return getParentPath(itemPath)
    },
    []
  )

  return {
    ...store,
    refreshTree,
    flushPendingTreeRefresh,
    openProject,
    createHtmlFile,
    createFolder,
    uploadFiles,
    deleteItem,
    renameItem,
    moveItem,
    moveItemToRoot,
    getContextTargetDir,
    importExternalPaths,
    importExternalFiles: importExternalPaths,
    resolveExternalDropTarget
  }
}
