import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useIPC } from '@renderer/hooks/useIPC'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { attachPathToChat } from '@renderer/services/chat/chatAttachments'

export function FileTreeContextMenu() {
  const contextMenu = useFileTreeStore((s) => s.contextMenu)
  const setContextMenu = useFileTreeStore((s) => s.setContextMenu)
  const ipc = useIPC()
  const { createHtmlFile, createFolder, uploadFiles, deleteItem, getContextTargetDir } =
    useFileTree()
  const menuRef = useRef<HTMLDivElement>(null)
  const { canEdit } = getProjectPermissions()

  useEffect(() => {
    if (!contextMenu) return

    const close = () => setContextMenu(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()

    window.addEventListener('click', close)
    window.addEventListener('contextmenu', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('contextmenu', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu, setContextMenu])

  if (!contextMenu) return null

  const targetDir = getContextTargetDir()
  const canDelete = contextMenu.targetType !== 'root'
  const canRename = contextMenu.targetType !== 'root'
  const canAttachToChat =
    contextMenu.targetType === 'file' || contextMenu.targetType === 'directory'
  const isHtmlFile =
    contextMenu.targetType === 'file' &&
    contextMenu.targetPath.toLowerCase().endsWith('.html')
  const isDiagramFile =
    contextMenu.targetType === 'file' &&
    contextMenu.targetPath.toLowerCase().endsWith('.excalidraw')

  const createDiagram = async () => {
    const result = await ipc.createDiagramWindow()
    if (!result.success) {
      useFileTreeStore.getState().setError(result.error ?? '无法创建图表')
    }
  }

  const items = [
    {
      label: '新建 HTML 文件',
      disabled: !canEdit,
      action: () => targetDir && createHtmlFile(targetDir)
    },
    {
      label: '创建图表',
      disabled: !canEdit,
      action: () => void createDiagram()
    },
    {
      label: '新建文件夹',
      disabled: !canEdit,
      action: () => targetDir && createFolder(targetDir)
    },
    {
      label: '上传文件',
      disabled: !canEdit,
      action: () => targetDir && uploadFiles(targetDir)
    },
    ...(isDiagramFile
      ? [
          { divider: true } as const,
          {
            label: '编辑',
            disabled: !canEdit,
            action: async () => {
              const result = await ipc.openDiagramFileWindow(contextMenu.targetPath)
              if (!result.success) {
                useFileTreeStore.getState().setError(result.error ?? '无法打开图表编辑窗口')
              }
            }
          }
        ]
      : []),
    { divider: true },
    {
      label: '添加到 AI 对话',
      disabled: !canAttachToChat || !canEdit,
      action: () => {
        if (!canAttachToChat) return
        const kind = contextMenu.targetType === 'directory' ? 'directory' : 'file'
        void attachPathToChat(ipc, contextMenu.targetPath, kind)
      }
    },
    { divider: true },
    {
      label: '在默认浏览器中打开',
      disabled: !isHtmlFile,
      action: async () => {
        if (!isHtmlFile) return
        const result = await ipc.openPath(contextMenu.targetPath)
        if (!result.success) {
          useFileTreeStore.getState().setError(result.error ?? '无法在浏览器中打开该文件')
        }
      }
    },
    { divider: true },
    {
      label: '重命名',
      disabled: !canRename || !canEdit,
      action: () => {
        if (canRename && canEdit) {
          useFileTreeStore.getState().setRenamingPath(contextMenu.targetPath)
        }
      }
    },
    {
      label: '删除',
      disabled: !canDelete || !canEdit,
      danger: true,
      action: () => canDelete && canEdit && deleteItem(contextMenu.targetPath)
    }
  ]

  return (
    <AnimatePresence>
      <motion.div
        ref={menuRef}
        initial={{ opacity: 0, scale: 0.95, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        style={{ left: contextMenu.x, top: contextMenu.y }}
        className="fixed z-[100] min-w-[108px] py-1 rounded-lg
                   bg-surface-elevated border border-border shadow-panel
                   backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((item, i) =>
          'divider' in item ? (
            <div key={i} className="my-1 h-px bg-border-subtle" />
          ) : (
            <button
              key={item.label}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                item.action?.()
                setContextMenu(null)
              }}
              className={`
                w-full px-2 py-1.5 text-left text-xs transition-colors whitespace-nowrap
                disabled:opacity-40 disabled:cursor-not-allowed
                ${item.danger
                  ? 'text-danger hover:bg-danger/10'
                  : 'text-foreground hover:bg-border-subtle'
                }
              `}
            >
              {item.label}
            </button>
          )
        )}
      </motion.div>
    </AnimatePresence>
  )
}
