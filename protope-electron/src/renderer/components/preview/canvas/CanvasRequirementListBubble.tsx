import { useRef } from 'react'
import { motion } from 'framer-motion'
import type { RequirementItem } from '@shared/types/requirements'
import { getRequirementScopeLabel } from '@shared/requirements/createRequirementFromContext'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'

interface CanvasRequirementListBubbleProps {
  items: RequirementItem[]
  anchor: DOMRect
  onSelect: (item: RequirementItem) => void
  onCreate: () => void
  onClose: () => void
}

/** Position helper — anchor below the trigger, clamped within viewport. */
function placement(anchor: DOMRect, bubbleWidth = 280, bubbleMaxHeight = 320) {
  const margin = 12
  const left = Math.min(
    Math.max(margin, anchor.left + anchor.width / 2 - bubbleWidth / 2),
    window.innerWidth - bubbleWidth - margin
  )
  let top = anchor.bottom + 8
  if (top + bubbleMaxHeight > window.innerHeight - margin) {
    top = Math.max(margin, anchor.top - bubbleMaxHeight - 8)
  }
  return { left, top, width: bubbleWidth, maxHeight: bubbleMaxHeight }
}

export function CanvasRequirementListBubble({
  items,
  anchor,
  onSelect,
  onCreate,
  onClose
}: CanvasRequirementListBubbleProps) {
  const ref = useRef<HTMLDivElement>(null)
  const pos = placement(anchor)

  useDismissOnOutsideInteract(ref, onClose)

  const sortedItems = [...items].sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.96, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 4 }}
      transition={{ type: 'spring', stiffness: 480, damping: 32 }}
      style={{ position: 'fixed', left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight, zIndex: 220 }}
      className="rounded-xl border border-border bg-surface-elevated shadow-panel overflow-hidden flex flex-col"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-2 border-b border-border-subtle flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-foreground-muted">
          该页面需求 ({items.length})
        </span>
        <button
          type="button"
          onClick={onCreate}
          className="text-[11px] text-accent hover:text-accent/80"
        >
          + 新建
        </button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {sortedItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            className="w-full text-left px-3 py-2 hover:bg-border-subtle transition-colors border-b border-border-subtle last:border-b-0"
          >
            <div className="text-[12px] font-medium text-foreground truncate">
              {item.name || '未命名需求'}
            </div>
            <div className="text-[10px] text-foreground-subtle mt-0.5 flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-border-subtle">
                {getRequirementScopeLabel(item.targetScope)}
              </span>
              <span className="truncate">
                {new Date(item.updatedAt).toLocaleString()}
              </span>
            </div>
          </button>
        ))}
      </div>
    </motion.div>
  )
}
