import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { springTransition } from '@renderer/lib/motion'

interface ResizablePanelProps {
  visible: boolean
  width: number
  minWidth?: number
  maxWidth?: number
  side: 'left' | 'right'
  onWidthChange: (width: number) => void
  children?: ReactNode
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function ResizablePanel({
  visible,
  width,
  minWidth = 200,
  maxWidth = 560,
  side,
  onWidthChange,
  children
}: ResizablePanelProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [dragWidth, setDragWidth] = useState(width)
  const rafRef = useRef<number | null>(null)
  const pendingWidthRef = useRef(width)

  useEffect(() => {
    if (!isDragging) {
      setDragWidth(width)
    }
  }, [isDragging, width])

  const handleResizeStart = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault()
      setIsDragging(true)
      const startX = event.clientX
      const startWidth = width
      pendingWidthRef.current = startWidth
      setDragWidth(startWidth)

      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const flushWidth = () => {
        rafRef.current = null
        setDragWidth(pendingWidthRef.current)
      }

      const onMove = (moveEvent: MouseEvent) => {
        const delta = side === 'left' ? moveEvent.clientX - startX : startX - moveEvent.clientX
        pendingWidthRef.current = clamp(startWidth + delta, minWidth, maxWidth)
        if (rafRef.current == null) {
          rafRef.current = window.requestAnimationFrame(flushWidth)
        }
      }

      const onUp = () => {
        if (rafRef.current != null) {
          window.cancelAnimationFrame(rafRef.current)
          rafRef.current = null
        }
        setIsDragging(false)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        window.removeEventListener('mousemove', onMove)
        window.removeEventListener('mouseup', onUp)
        onWidthChange(pendingWidthRef.current)
      }

      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onUp)
    },
    [maxWidth, minWidth, onWidthChange, side, width]
  )

  const renderedWidth = isDragging ? dragWidth : width

  return (
    <AnimatePresence initial={false}>
      {visible ? (
        isDragging ? (
          <aside
            className={`
              relative shrink-0 overflow-hidden bg-surface-elevated
              border-border-subtle flex flex-col
              ${side === 'left' ? 'border-r' : 'border-l'}
            `}
            style={{ width: renderedWidth }}
          >
            {children}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={side === 'left' ? '调整左侧边栏宽度' : '调整右侧边栏宽度'}
              onMouseDown={handleResizeStart}
              className={`
                absolute top-0 z-20 h-full w-1.5 cursor-col-resize
                hover:bg-accent/30 active:bg-accent/50 transition-colors
                ${side === 'left' ? 'right-0' : 'left-0'}
              `}
            />
          </aside>
        ) : (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={springTransition}
            className={`
              relative shrink-0 overflow-hidden bg-surface-elevated
              border-border-subtle flex flex-col
              ${side === 'left' ? 'border-r' : 'border-l'}
            `}
            style={{ width }}
          >
            {children}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={side === 'left' ? '调整左侧边栏宽度' : '调整右侧边栏宽度'}
              onMouseDown={handleResizeStart}
              className={`
                absolute top-0 z-20 h-full w-1.5 cursor-col-resize
                hover:bg-accent/30 active:bg-accent/50 transition-colors
                ${side === 'left' ? 'right-0' : 'left-0'}
              `}
            />
          </motion.aside>
        )
      ) : null}
    </AnimatePresence>
  )
}
