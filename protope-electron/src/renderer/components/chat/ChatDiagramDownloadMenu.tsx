import { memo, useEffect, useRef, useState } from 'react'
import type { DiagramExportFormat } from '@renderer/services/chat/diagramExport'
import { ChatBlockIconButton } from './ChatBlockHeader'

interface ChatDiagramDownloadMenuProps {
  disabled?: boolean
  busy?: boolean
  dropDirection?: 'down' | 'up'
  onDownload: (format: DiagramExportFormat) => void
}

export const ChatDiagramDownloadMenu = memo(function ChatDiagramDownloadMenu({
  disabled = false,
  busy = false,
  dropDirection = 'down',
  onDownload
}: ChatDiagramDownloadMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [open])

  const handleSelect = (format: DiagramExportFormat) => {
    setOpen(false)
    onDownload(format)
  }

  return (
    <div ref={rootRef} className="relative">
      <ChatBlockIconButton
        label="下载"
        onClick={() => !disabled && !busy && setOpen((value) => !value)}
        active={busy || open}
      />

      {open ? (
        <div
          className={`absolute z-20 min-w-[168px] rounded-lg border border-border-subtle bg-surface-elevated shadow-panel py-1 ${
            dropDirection === 'up'
              ? 'left-1/2 bottom-full mb-2 -translate-x-1/2'
              : 'right-0 top-full mt-1'
          }`}
        >
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-[11px] text-foreground hover:bg-surface transition-colors"
            onClick={() => handleSelect('pdf')}
          >
            <span className="font-medium">PDF</span>
            <span className="ml-1.5 text-accent">推荐</span>
            <p className="mt-0.5 text-foreground-muted leading-snug">矢量导出，样式还原度高</p>
          </button>
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-[11px] text-foreground hover:bg-surface transition-colors border-t border-border-subtle"
            onClick={() => handleSelect('png')}
          >
            <span className="font-medium">PNG</span>
            <p className="mt-0.5 text-foreground-muted leading-snug">3 倍分辨率位图</p>
          </button>
        </div>
      ) : null}
    </div>
  )
})
