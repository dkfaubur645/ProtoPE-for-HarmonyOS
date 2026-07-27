import { useState, useRef, useEffect, memo } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { motion, AnimatePresence } from 'framer-motion'
import type { FlatTreeItem } from '@shared/types/file-tree'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useEditor } from '@renderer/hooks/useEditor'
import { usePreview } from '@renderer/hooks/usePreview'
import { useProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { isImeComposing } from '@renderer/utils/imeComposition'
import { FileTypeIcon, ChevronIcon } from './FileTreeIcons'
import { FileTreeDropIndicator } from './FileTreeDropIndicator'
import { ROW_HEIGHT } from './dnd-utils'
import {
  hasExternalFiles,
  getExternalFilePaths
} from './external-drop-utils'
import { isWebPrototypeExtension } from '@shared/constants'
import { isPreviewableFile } from '@shared/preview/previewFileKind'
import {
  setProtopeFileDragData,
  isAttachableProjectFile
} from './internal-drag-utils'
import { pathsEqual } from './tree-utils'
import { FileTreeEmptyDropZone } from './FileTreeEmptyDropZone'

interface FileTreeRowProps {
  item: FlatTreeItem
}

export const FileTreeRow = memo(function FileTreeRow({ item }: FileTreeRowProps) {
  if (item.isEmptyFolderDropZone) {
    return <FileTreeEmptyDropZone item={item} />
  }

  const selectedPath = useFileTreeStore((s) => s.selectedPath)
  const renamingPath = useFileTreeStore((s) => s.renamingPath)
  const dragState = useFileTreeStore((s) => s.dragState)
  const externalDropTarget = useFileTreeStore((s) => s.externalDropTarget)
  const toggleExpanded = useFileTreeStore((s) => s.toggleExpanded)
  const setSelectedPath = useFileTreeStore((s) => s.setSelectedPath)
  const setContextMenu = useFileTreeStore((s) => s.setContextMenu)
  const setExternalDropTarget = useFileTreeStore((s) => s.setExternalDropTarget)
  const htmlDisplayNames = useFileTreeStore((s) => s.htmlDisplayNames)
  const { renameItem, importExternalPaths, resolveExternalDropTarget } = useFileTree()
  const { openFile } = useEditor()
  const { openPreviewFile } = usePreview()
  const { canEdit } = useProjectPermissions()

  const isSelected = selectedPath === item.path
  const isRenaming = renamingPath === item.path
  const isDragging = dragState?.activeId != null && pathsEqual(dragState.activeId, item.path)
  const isOver =
    dragState?.overId != null &&
    (dragState.overId === item.path || pathsEqual(dragState.overId, item.path))
  const dropPosition = isOver ? dragState?.position : null
  const dropTargetDir = resolveExternalDropTarget(item.path, item.type)
  const isExternalDropOver = externalDropTarget === dropTargetDir

  const { attributes, listeners, setNodeRef: setDragRef, transform, isDragging: dndDragging } =
    useDraggable({ id: item.path, disabled: isRenaming || !canEdit })

  const { setNodeRef: setDropRef, isOver: dndOver } = useDroppable({ id: item.path })

  const style = {
    transform: CSS.Translate.toString(transform),
    height: ROW_HEIGHT,
    paddingLeft: 8 + item.depth * 14
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setSelectedPath(item.path)
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      targetPath: item.path,
      targetType: item.type
    })
  }

  const handleExternalDragOver = (e: React.DragEvent) => {
    if (!hasExternalFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    setExternalDropTarget(dropTargetDir)
  }

  const handleExternalDrop = async (e: React.DragEvent) => {
    if (!hasExternalFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    setExternalDropTarget(null)

    const paths = getExternalFilePaths(e)
    await importExternalPaths(paths, dropTargetDir)
  }

  const handleClick = async () => {
    setSelectedPath(item.path)
    if (item.type === 'file' && isWebPrototypeExtension(item.extension ?? '')) {
      await openFile(item.path)
    }
  }

  const displayName =
    item.type === 'file' && item.extension?.toLowerCase() === '.html'
      ? htmlDisplayNames[item.path] ?? item.name
      : item.name

  return (
    <div
      ref={setDropRef}
      style={style}
      className={`
        relative flex items-center gap-1 pr-2 group
        ${dndDragging || isDragging ? 'opacity-40' : ''}
        ${dndOver && item.type === 'directory' ? 'bg-accent/5' : ''}
        ${isExternalDropOver ? 'bg-accent/10 ring-1 ring-inset ring-accent/30' : ''}
      `}
      onContextMenu={handleContextMenu}
      onDragOver={handleExternalDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setExternalDropTarget(null)
        }
      }}
      onDrop={handleExternalDrop}
    >
      <AnimatePresence>
        {isOver && dropPosition ? (
          <FileTreeDropIndicator position={dropPosition} isFolder={item.type === 'directory'} />
        ) : null}
      </AnimatePresence>

      <button
        type="button"
        className="w-4 h-4 flex items-center justify-center shrink-0 text-foreground-subtle
                   hover:text-foreground"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          if (item.type === 'directory') toggleExpanded(item.path)
        }}
      >
        {item.hasChildren || item.type === 'directory' ? (
          <ChevronIcon expanded={item.isExpanded} />
        ) : (
          <span className="w-2.5" />
        )}
      </button>

      <div
        ref={setDragRef}
        {...attributes}
        {...listeners}
        className={`
          flex-1 flex items-center gap-1.5 min-w-0 h-full rounded-md px-1 cursor-grab active:cursor-grabbing
          transition-colors duration-150 touch-none
          ${isSelected ? 'bg-accent-muted text-accent' : 'hover:bg-border-subtle text-foreground-muted hover:text-foreground'}
        `}
        onClick={(e) => {
          e.stopPropagation()
          handleClick()
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          if (item.type === 'directory') {
            toggleExpanded(item.path)
            return
          }
          if (isPreviewableFile(item.path)) {
            void openPreviewFile(item.path)
          }
        }}
      >
        <span
          draggable={
            item.type === 'file' && isAttachableProjectFile(item.path) && !isRenaming
          }
          onDragStart={(e) => {
            if (item.type !== 'file' || !isAttachableProjectFile(item.path)) return
            e.stopPropagation()
            setProtopeFileDragData(e, item.path)
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="shrink-0 cursor-grab active:cursor-grabbing"
          title="拖到 AI 对话框引用"
        >
          <FileTypeIcon extension={item.extension} type={item.type} />
        </span>

        {isRenaming ? (
          <RenameInput
            defaultValue={item.name}
            onConfirm={(name) => renameItem(item.path, name)}
            onCancel={() => useFileTreeStore.getState().setRenamingPath(null)}
          />
        ) : (
          <span className="truncate text-[12px] leading-none select-none" title={item.path}>
            {displayName}
          </span>
        )}
      </div>
    </div>
  )
})

function RenameInput({
  defaultValue,
  onConfirm,
  onCancel
}: {
  defaultValue: string
  onConfirm: (name: string) => void
  onCancel: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(defaultValue)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const commit = () => onConfirm(value)

  return (
    <input
      ref={inputRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (isImeComposing(e)) return
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') onCancel()
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex-1 min-w-0 h-5 px-1 text-[12px] bg-surface border border-accent/50
                 rounded outline-none text-foreground"
    />
  )
}
