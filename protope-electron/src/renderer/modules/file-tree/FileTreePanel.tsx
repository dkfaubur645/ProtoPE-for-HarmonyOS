import { FileTree } from '@renderer/components/file-tree/FileTree'
import { FileTreeContextMenu } from '@renderer/components/file-tree/FileTreeContextMenu'
import { FileTreeHeaderMenu } from '@renderer/components/file-tree/FileTreeHeaderMenu'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'

function openRootContextMenu(
  e: React.MouseEvent,
  rootPath: string | null,
  setContextMenu: ReturnType<typeof useFileTreeStore.getState>['setContextMenu']
) {
  if (!rootPath) return
  e.preventDefault()
  e.stopPropagation()
  setContextMenu({
    x: e.clientX,
    y: e.clientY,
    targetPath: rootPath,
    targetType: 'root'
  })
}

export function FileTreePanel() {
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const setContextMenu = useFileTreeStore((s) => s.setContextMenu)

  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="panel-header justify-between gap-2">
        <span className="text-[10px] font-semibold text-foreground-subtle uppercase tracking-wider">
          资源管理器
        </span>
        <FileTreeHeaderMenu rootPath={rootPath} />
      </div>

      <div
        className="flex-1 overflow-hidden min-h-0"
        onContextMenu={(e) => openRootContextMenu(e, rootPath, setContextMenu)}
      >
        <FileTree />
      </div>

      <FileTreeContextMenu />
    </div>
  )
}
