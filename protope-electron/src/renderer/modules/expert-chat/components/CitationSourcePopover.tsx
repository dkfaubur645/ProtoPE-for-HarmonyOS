import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChatSearchSource } from '@shared/types/ai'

interface CitationSourcePopoverProps {
  anchorRef: React.RefObject<HTMLElement | null>
  open: boolean
  source: ChatSearchSource | null
  index: number
}

export function CitationSourcePopover({
  anchorRef,
  open,
  source,
  index
}: CitationSourcePopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState<{ top: number; left: number; maxWidth: number } | null>(null)

  useEffect(() => {
    if (!open || !anchorRef.current) {
      setStyle(null)
      return
    }

    const update = () => {
      const anchor = anchorRef.current
      if (!anchor) return

      const rect = anchor.getBoundingClientRect()
      const panelWidth = Math.min(320, window.innerWidth - 24)
      let left = rect.left + rect.width / 2 - panelWidth / 2
      left = Math.max(12, Math.min(left, window.innerWidth - panelWidth - 12))

      let top = rect.bottom + 8
      const estimatedHeight = 160
      if (top + estimatedHeight > window.innerHeight - 12) {
        top = Math.max(12, rect.top - estimatedHeight - 8)
      }

      setStyle({ top, left, maxWidth: panelWidth })
    }

    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [anchorRef, open, source, index])

  if (!open || !style) return null

  const title = source?.title?.trim() || '（无标题）'
  const url = source?.url?.trim() ?? ''
  const snippet = source?.snippet?.trim() ?? ''

  return createPortal(
    <div
      ref={panelRef}
      role="tooltip"
      className="fixed z-[100] rounded-xl border border-border-subtle bg-surface-elevated shadow-panel p-3 pointer-events-none"
      style={{ top: style.top, left: style.left, width: style.maxWidth }}
    >
      <p className="text-[10px] text-foreground-subtle mb-1">来源 [{index}]</p>
      {source ? (
        <>
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] font-medium text-citation hover:opacity-80 pointer-events-auto line-clamp-2"
            >
              {title}
            </a>
          ) : (
            <p className="text-[12px] font-medium text-foreground line-clamp-2">{title}</p>
          )}
          {url ? (
            <p className="text-[10px] text-foreground-subtle mt-1 break-all pointer-events-none">
              {url}
            </p>
          ) : null}
          {snippet ? (
            <p className="text-[11px] text-foreground-muted mt-2 leading-relaxed line-clamp-4 pointer-events-none">
              {snippet}
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-[11px] text-foreground-muted">来源不可用</p>
      )}
    </div>,
    document.body
  )
}
