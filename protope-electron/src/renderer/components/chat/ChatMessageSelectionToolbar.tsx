import { memo, useCallback, useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { copyText } from '@renderer/services/expert/expertExport'
import { useAppStore } from '@renderer/stores/useAppStore'
import { randomUUID } from '@renderer/utils/id'

interface ToolbarState {
  x: number
  y: number
  text: string
}

interface ChatMessageSelectionToolbarProps {
  containerRef: RefObject<HTMLElement | null>
  onQuote: (text: string) => void
}

function showToast(title: string, message: string) {
  useAppStore.getState().setDemoToast({ id: randomUUID(), title, message })
  setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
}

function getSelectedBubbleText(container: HTMLElement): ToolbarState | null {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null

  const text = selection.toString().trim()
  if (!text) return null

  const range = selection.getRangeAt(0)
  if (!container.contains(range.commonAncestorContainer)) return null

  const anchorNode =
    range.commonAncestorContainer.nodeType === Node.TEXT_NODE
      ? range.commonAncestorContainer.parentElement
      : (range.commonAncestorContainer as Element)
  const bubble = anchorNode?.closest('[data-chat-message-bubble]')
  if (!bubble || !container.contains(bubble)) return null

  const rect = range.getBoundingClientRect()
  return {
    x: rect.left + rect.width / 2,
    y: rect.bottom + 8,
    text
  }
}

export const ChatMessageSelectionToolbar = memo(function ChatMessageSelectionToolbar({
  containerRef,
  onQuote
}: ChatMessageSelectionToolbarProps) {
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null)

  const hideToolbar = useCallback(() => {
    setToolbar(null)
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleMouseUp = (event: MouseEvent) => {
      if (event.button !== 0) return
      requestAnimationFrame(() => {
        const next = getSelectedBubbleText(container)
        setToolbar(next)
      })
    }

    const handleScroll = () => hideToolbar()

    container.addEventListener('mouseup', handleMouseUp)
    container.addEventListener('scroll', handleScroll, true)
    return () => {
      container.removeEventListener('mouseup', handleMouseUp)
      container.removeEventListener('scroll', handleScroll, true)
    }
  }, [containerRef, hideToolbar])

  useEffect(() => {
    if (!toolbar) return

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('[data-chat-selection-toolbar]')) return
      hideToolbar()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideToolbar()
    }

    window.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [toolbar, hideToolbar])

  const handleQuote = () => {
    if (!toolbar) return
    onQuote(toolbar.text)
    window.getSelection()?.removeAllRanges()
    hideToolbar()
  }

  const handleCopy = async () => {
    if (!toolbar) return
    const ok = await copyText(toolbar.text)
    showToast(ok ? '已复制' : '复制失败', ok ? '选中文本已复制到剪贴板' : '请检查剪贴板权限')
    window.getSelection()?.removeAllRanges()
    hideToolbar()
  }

  if (!toolbar) return null

  return createPortal(
    <div
      data-chat-selection-toolbar
      className="fixed z-[350] flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-elevated shadow-panel p-1 -translate-x-1/2"
      style={{ left: toolbar.x, top: toolbar.y }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className="px-2.5 py-1 text-[11px] rounded-md text-foreground hover:bg-surface transition-colors"
        onClick={handleQuote}
      >
        引用
      </button>
      <button
        type="button"
        className="px-2.5 py-1 text-[11px] rounded-md text-foreground hover:bg-surface transition-colors"
        onClick={() => void handleCopy()}
      >
        复制
      </button>
    </div>,
    document.body
  )
})
