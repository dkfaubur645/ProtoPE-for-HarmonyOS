import { useCallback, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppPreferencesStore } from '@renderer/stores/useAppPreferencesStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useEditor } from '@renderer/hooks/useEditor'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { persistProjectWorkspace } from '@renderer/services/project/persistProjectWorkspace'
import { randomUUID } from '@renderer/utils/id'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'

interface FileTreeHeaderMenuProps {
  rootPath: string | null
}

function showExportToast(title: string, message: string, timeout = 4000) {
  useAppStore.getState().setDemoToast({
    id: randomUUID(),
    title,
    message
  })
  window.setTimeout(() => useAppStore.getState().setDemoToast(null), timeout)
}

export function FileTreeHeaderMenu({ rootPath }: FileTreeHeaderMenuProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const ipc = useIPC()
  const { saveFile } = useEditor()
  const { createHtmlFile, createFolder, uploadFiles } = useFileTree()
  const fileExplorerDisplayMode = useAppPreferencesStore((s) => s.fileExplorerDisplayMode)
  const setFileExplorerDisplayMode = useAppPreferencesStore((s) => s.setFileExplorerDisplayMode)
  const { canEdit, readOnlyMessage } = getProjectPermissions()

  const closeMenu = useCallback(() => setOpen(false), [])
  useDismissOnOutsideInteract(menuRef, closeMenu, { enabled: open })

  if (!rootPath) return null

  const runAction = (action: () => void) => {
    action()
    setOpen(false)
  }

  const createDiagram = async () => {
    const result = await ipc.createDiagramWindow()
    if (!result.success) {
      useFileTreeStore.getState().setError(result.error ?? '无法创建图表')
    }
  }

  const exportHtmlProject = async () => {
    if (!rootPath) {
      showExportToast('无法导出', '请先打开一个项目', 3000)
      return
    }
    if (!canEdit) {
      showExportToast('无法导出', readOnlyMessage, 3000)
      return
    }

    useAppStore.getState().setLoading(true)
    try {
      await persistProjectWorkspace(ipc, saveFile)
      const result = await ipc.exportHtmlProject()
      if (result.success && result.data) {
        showExportToast('导出成功', result.data.exportPath)
      } else if (result.error && result.error !== '已取消') {
        showExportToast('导出失败', result.error)
      }
    } catch (err) {
      showExportToast('导出失败', err instanceof Error ? err.message : String(err))
    } finally {
      useAppStore.getState().setLoading(false)
    }
  }

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        aria-label="资源管理器操作"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="w-6 h-6 flex items-center justify-center rounded-md
                   text-foreground-subtle hover:text-foreground hover:bg-border-subtle
                   transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="19" cy="12" r="1.75" />
        </svg>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="absolute right-0 top-full mt-1 z-[200] min-w-[148px] py-1 rounded-lg
                       bg-surface-elevated border border-border shadow-panel backdrop-blur-xl"
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            {[
              {
                label: '新建 HTML 文件',
                disabled: !canEdit,
                action: () => runAction(() => void createHtmlFile(rootPath))
              },
              {
                label: '创建图表',
                disabled: !canEdit,
                action: () => runAction(() => void createDiagram())
              },
              {
                label: '新建文件夹',
                disabled: !canEdit,
                action: () => runAction(() => void createFolder(rootPath))
              },
              {
                label: '上传文件',
                disabled: !canEdit,
                action: () => runAction(() => void uploadFiles(rootPath))
              },
              { divider: true },
              {
                label: '导出 HTML 项目',
                disabled: !canEdit,
                action: () => runAction(() => void exportHtmlProject())
              },
              { divider: true },
              {
                label:
                  fileExplorerDisplayMode === 'html-only'
                    ? '显示全部文件'
                    : '仅显示 HTML 文件',
                disabled: false,
                action: () =>
                  runAction(() =>
                    setFileExplorerDisplayMode(
                      fileExplorerDisplayMode === 'html-only' ? 'all' : 'html-only'
                    )
                  )
              }
            ].map((item, index) =>
              'divider' in item ? (
                <div key={`divider-${index}`} className="my-1 border-t border-border-subtle" />
              ) : (
                <button
                  key={item.label}
                  type="button"
                  disabled={item.disabled}
                  onClick={item.action}
                  className="w-full px-2.5 py-1.5 text-left text-xs text-foreground
                             hover:bg-border-subtle transition-colors whitespace-nowrap
                             disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {item.label}
                </button>
              )
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
