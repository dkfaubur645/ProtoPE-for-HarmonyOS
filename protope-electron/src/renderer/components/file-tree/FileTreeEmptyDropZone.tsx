import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { FlatTreeItem } from '@shared/types/file-tree'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { ROW_HEIGHT } from './dnd-utils'
import { pathsEqual } from './tree-utils'

interface FileTreeEmptyDropZoneProps {
  item: FlatTreeItem
}

export function FileTreeEmptyDropZone({ item }: FileTreeEmptyDropZoneProps) {
  const dragState = useFileTreeStore((s) => s.dragState)
  const dropId = item.id
  const isOver =
    dragState?.overId === dropId ||
    (dragState?.overId != null && pathsEqual(dragState.overId, dropId))

  const { setNodeRef, isOver: dndOver } = useDroppable({ id: dropId })

  return (
    <div
      ref={setNodeRef}
      style={{
        height: ROW_HEIGHT,
        paddingLeft: 8 + item.depth * 14
      }}
      className={`
        relative flex items-center mx-2 rounded-md border border-dashed text-[10px]
        ${isOver || dndOver
          ? 'border-accent/50 bg-accent/10 text-accent'
          : 'border-border-subtle/80 text-foreground-subtle/70'}
      `}
    >
      <span className="pl-6 truncate">拖放文件到此处</span>
    </div>
  )
}
