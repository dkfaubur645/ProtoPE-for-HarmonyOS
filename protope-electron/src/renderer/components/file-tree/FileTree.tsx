import { useRef, useMemo, useState, useCallback, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  MeasuringStrategy,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent
} from '@dnd-kit/core'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppPreferencesStore } from '@renderer/stores/useAppPreferencesStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { FileTreeRow } from './FileTreeRow'
import {
  fileTreeCollisionDetection,
  getDropPosition,
  getPointerY,
  ROW_HEIGHT
} from './dnd-utils'
import { flattenVisibleTree, filterTreeForDisplay, ROOT_DROP_ID, pathsEqual } from './tree-utils'

function findFlatItemByDropId(
  flatItems: ReturnType<typeof flattenVisibleTree>,
  overId: string
) {
  return flatItems.find((item) => item.id === overId || pathsEqual(item.path, overId))
}
import { FileTypeIcon } from './FileTreeIcons'
import {
  hasExternalFiles,
  getExternalFilePaths
} from './external-drop-utils'

const AUTO_EXPAND_MS = 450

function ScrollDropArea({
  scrollRef,
  className,
  children,
  onPointerMove,
  onDragOver,
  onDragLeave,
  onDrop,
  onContextMenu
}: {
  scrollRef: (node: HTMLDivElement | null) => void
  className: string
  children: ReactNode
  onPointerMove: (e: React.PointerEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const { setNodeRef } = useDroppable({ id: ROOT_DROP_ID })

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      scrollRef(node)
      setNodeRef(node)
    },
    [scrollRef, setNodeRef]
  )

  return (
    <div
      ref={setRefs}
      className={className}
      onPointerMove={onPointerMove}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onContextMenu={onContextMenu}
    >
      {children}
    </div>
  )
}

function RootDropSpacer({
  active,
  onContextMenu
}: {
  active: boolean
  onContextMenu: (e: React.MouseEvent) => void
}) {
  return (
    <div
      className={`
        flex-1 min-h-[72px] transition-colors rounded-md mx-1
        ${active ? 'bg-accent/10 ring-1 ring-inset ring-accent/25' : ''}
      `}
      onContextMenu={onContextMenu}
      aria-hidden
    />
  )
}

export function FileTree() {
  const tree = useFileTreeStore((s) => s.tree)
  const expandedPaths = useFileTreeStore((s) => s.expandedPaths)
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const isLoading = useFileTreeStore((s) => s.isLoading)
  const dragState = useFileTreeStore((s) => s.dragState)
  const externalDropTarget = useFileTreeStore((s) => s.externalDropTarget)
  const setDragState = useFileTreeStore((s) => s.setDragState)
  const updateDragOver = useFileTreeStore((s) => s.updateDragOver)
  const expandPath = useFileTreeStore((s) => s.expandPath)
  const setContextMenu = useFileTreeStore((s) => s.setContextMenu)
  const setExternalDropTarget = useFileTreeStore((s) => s.setExternalDropTarget)
  const { moveItem, moveItemToRoot, importExternalPaths, flushPendingTreeRefresh } = useFileTree()

  const parentRef = useRef<HTMLDivElement | null>(null)
  const pointerRef = useRef({ y: 0 })
  const expandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingExpandPathRef = useRef<string | null>(null)
  const [isRootDropOver, setIsRootDropOver] = useState(false)

  const scrollRef = useCallback((node: HTMLDivElement | null) => {
    parentRef.current = node
  }, [])

  const fileExplorerDisplayMode = useAppPreferencesStore((s) => s.fileExplorerDisplayMode)
  const flatItems = useMemo(() => {
    const expanded = new Set(Object.keys(expandedPaths).filter((k) => expandedPaths[k]))
    const visibleTree = filterTreeForDisplay(tree, {
      htmlOnly: fileExplorerDisplayMode === 'html-only'
    })
    return flattenVisibleTree(visibleTree, expanded)
  }, [tree, expandedPaths, fileExplorerDisplayMode])

  const virtualizer = useVirtualizer({
    count: flatItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12
  })

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 }
    })
  )

  const activeItem = dragState
    ? flatItems.find((i) => pathsEqual(i.path, dragState.activeId))
    : null

  const clearExpandTimer = useCallback(() => {
    if (expandTimerRef.current) {
      clearTimeout(expandTimerRef.current)
      expandTimerRef.current = null
    }
    pendingExpandPathRef.current = null
  }, [])

  const scheduleExpand = useCallback(
    (path: string) => {
      if (expandTimerRef.current && pendingExpandPathRef.current === path) return

      if (expandTimerRef.current) {
        clearTimeout(expandTimerRef.current)
      }

      pendingExpandPathRef.current = path
      expandTimerRef.current = setTimeout(() => {
        expandPath(path)
        expandTimerRef.current = null
        pendingExpandPathRef.current = null
      }, AUTO_EXPAND_MS)
    },
    [expandPath]
  )

  const handleDragStart = (event: DragStartEvent) => {
    clearExpandTimer()
    setDragState({
      activeId: String(event.active.id),
      overId: null,
      position: 'inside'
    })
  }

  const handleDragOver = (event: DragOverEvent) => {
    const overId = event.over ? String(event.over.id) : null
    if (!overId) {
      updateDragOver(null, 'inside')
      clearExpandTimer()
      return
    }

    if (overId === ROOT_DROP_ID) {
      updateDragOver(ROOT_DROP_ID, 'inside')
      clearExpandTimer()
      return
    }

    if (!event.over?.rect) {
      updateDragOver(null, 'inside')
      clearExpandTimer()
      return
    }

    const overItem = findFlatItemByDropId(flatItems, overId)
    if (!overItem) return

    if (overItem.isEmptyFolderDropZone) {
      updateDragOver(overId, 'inside')
      clearExpandTimer()
      return
    }

    const pointerY = getPointerY(
      event.activatorEvent,
      event.delta,
      pointerRef.current.y
    )
    const position = getDropPosition(pointerY, event.over.rect, overItem.type)
    updateDragOver(overItem.id === overId ? overId : overItem.path, position)

    if (overItem.type === 'directory' && position === 'inside' && !overItem.isExpanded) {
      scheduleExpand(overItem.path)
    } else {
      clearExpandTimer()
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const activeId = String(event.active.id)
    const overId = event.over ? String(event.over.id) : null
    const { dragState: currentDrag } = useFileTreeStore.getState()
    const position = currentDrag?.position ?? 'inside'

    if (overId === ROOT_DROP_ID) {
      await moveItemToRoot(activeId)
    } else if (overId) {
      const overItem = findFlatItemByDropId(flatItems, overId)
      if (overItem) {
        const dropPath = overItem.path
        const dropPosition = overItem.isEmptyFolderDropZone ? 'inside' : position
        const overType = overItem.isEmptyFolderDropZone ? 'directory' : overItem.type
        await moveItem(activeId, dropPath, overType, dropPosition)
      }
    }

    clearExpandTimer()
    setDragState(null)
    void flushPendingTreeRefresh()
  }

  const handleDragCancel = () => {
    clearExpandTimer()
    setDragState(null)
    void flushPendingTreeRefresh()
  }

  const handleRootDragOver = (e: React.DragEvent) => {
    if (!hasExternalFiles(e) || !rootPath) return
    e.preventDefault()
    e.stopPropagation()
    setIsRootDropOver(true)
    setExternalDropTarget(rootPath)
  }

  const handleRootDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsRootDropOver(false)
      setExternalDropTarget(null)
    }
  }

  const handleRootDrop = async (e: React.DragEvent) => {
    if (!hasExternalFiles(e) || !rootPath) return
    e.preventDefault()
    e.stopPropagation()
    setIsRootDropOver(false)
    setExternalDropTarget(null)

    const paths = getExternalFilePaths(e)
    await importExternalPaths(paths, rootPath)
  }

  const handleRootContextMenu = (e: React.MouseEvent) => {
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

  const isInternalRootOver = dragState?.overId === ROOT_DROP_ID

  if (!rootPath) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center">
        <p className="text-xs text-foreground-subtle">打开项目以查看文件树</p>
      </div>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={fileTreeCollisionDetection}
      measuring={{
        droppable: { strategy: MeasuringStrategy.Always }
      }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <ScrollDropArea
        scrollRef={scrollRef}
        className={`
          relative h-full overflow-y-auto overflow-x-hidden py-1
          ${isRootDropOver || externalDropTarget === rootPath || isInternalRootOver ? 'bg-accent/5' : ''}
        `}
        onPointerMove={(e) => {
          pointerRef.current.y = e.clientY
        }}
        onDragOver={handleRootDragOver}
        onDragLeave={handleRootDragLeave}
        onDrop={handleRootDrop}
        onContextMenu={handleRootContextMenu}
      >
        <div className="min-h-full flex flex-col">
          <AnimatePresence>
            {isRootDropOver ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-2 top-1 bottom-1 rounded-lg
                           border-2 border-dashed border-accent/40 bg-accent/5 z-10"
              />
            ) : null}
          </AnimatePresence>

          {isLoading && !dragState ? (
            <div className="flex items-center justify-center py-8">
              <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
          ) : flatItems.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center flex-1 py-10 px-4 text-center min-h-[120px]"
              onContextMenu={handleRootContextMenu}
            >
              <p className="text-xs text-foreground-subtle mb-1">空文件夹</p>
              <p className="text-[10px] text-foreground-subtle/70">
                拖拽文件到文件夹内，或拖到空白处移至项目根目录
              </p>
            </div>
          ) : (
            <>
              <div
                style={{ height: virtualizer.getTotalSize(), position: 'relative', width: '100%' }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const item = flatItems[virtualRow.index]
                  return (
                    <div
                      key={item.id}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualRow.start}px)`
                      }}
                    >
                      <FileTreeRow item={item} />
                    </div>
                  )
                })}
              </div>
              <RootDropSpacer
                active={isInternalRootOver}
                onContextMenu={handleRootContextMenu}
              />
            </>
          )}
        </div>
      </ScrollDropArea>

      <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
        {activeItem ? (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface-elevated
                       border border-accent/40 shadow-medium opacity-90"
            style={{ height: ROW_HEIGHT, paddingLeft: 8 + activeItem.depth * 14 }}
          >
            <FileTypeIcon extension={activeItem.extension} type={activeItem.type} />
            <span className="text-[12px] text-foreground">{activeItem.name}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
