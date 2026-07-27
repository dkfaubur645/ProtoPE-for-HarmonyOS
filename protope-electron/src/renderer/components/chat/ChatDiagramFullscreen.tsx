import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChatBlockIconButton } from './ChatBlockHeader'

interface ChatDiagramFullscreenProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  actions?: ReactNode
}

const MIN_ZOOM = 0.25
const MAX_ZOOM = 4
const ZOOM_STEP = 0.25

export const ChatDiagramFullscreen = memo(function ChatDiagramFullscreen({
  open,
  title,
  onClose,
  children,
  actions
}: ChatDiagramFullscreenProps) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const viewportRef = useRef<HTMLDivElement>(null)
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)

  useEffect(() => {
    if (!open) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
      setIsDragging(false)
      dragStartRef.current = null
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!isDragging) return

    const onMouseMove = (event: MouseEvent) => {
      const start = dragStartRef.current
      if (!start) return

      setPan({
        x: start.panX + event.clientX - start.x,
        y: start.panY + event.clientY - start.y
      })
    }

    const stopDragging = () => {
      setIsDragging(false)
      dragStartRef.current = null
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', stopDragging)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', stopDragging)
    }
  }, [isDragging])

  const clampZoom = (value: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))))

  const handleZoomOut = () => setZoom((value) => clampZoom(value - ZOOM_STEP))
  const handleZoomIn = () => setZoom((value) => clampZoom(value + ZOOM_STEP))

  const handleWheel = (event: React.WheelEvent) => {
    event.preventDefault()
    const delta = event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP
    setZoom((value) => clampZoom(value + delta))
  }

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()

    setIsDragging(true)
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      panX: pan.x,
      panY: pan.y
    }
  }

  const stopToolbarPointer = (event: React.MouseEvent) => {
    event.stopPropagation()
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="chat-diagram-fullscreen fixed inset-0 z-[400] bg-black/80"
          role="dialog"
          aria-label={title}
        >
          <div
            ref={viewportRef}
            className={`chat-diagram-fullscreen-viewport absolute inset-0 p-6 ${
              isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
          >
            <div
              className={`chat-diagram-fullscreen-content mx-auto ${
                isDragging ? '' : 'transition-transform duration-150'
              }`}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'top center'
              }}
            >
              {children}
            </div>
          </div>

          <div
            className="chat-diagram-fullscreen-toolbar"
            onMouseDown={stopToolbarPointer}
          >
            <ChatBlockIconButton label="缩小" onClick={handleZoomOut} />
            <span className="chat-diagram-fullscreen-toolbar-zoom tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <ChatBlockIconButton label="放大" onClick={handleZoomIn} />
            {actions ? (
              <>
                <span className="chat-diagram-fullscreen-toolbar-divider" aria-hidden />
                {actions}
              </>
            ) : null}
            <span className="chat-diagram-fullscreen-toolbar-divider" aria-hidden />
            <ChatBlockIconButton label="关闭" onClick={onClose} />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  )
})
