import { memo, useEffect, useRef } from 'react'
import type { CanvasCardLayout } from './useCanvasLayout'
import { useCardVisibility } from './useCardVisibility'
import { CANVAS_IFRAME_MIN_SCALE } from './canvasConstants'

interface CanvasPageCardProps {
  layout: CanvasCardLayout
  /** Full preview server URL for this html file (null = not ready / no server). */
  pageUrl: string | null
  /** Reference to the viewport scroll/clip element for IntersectionObserver. */
  viewportRef: React.RefObject<HTMLElement | null>
  /** Current canvas scale — used to apply low-zoom (LOD) optimizations. */
  scale: number
  /** Whether the current preview file (page-mode active) matches this card. */
  isActive: boolean
  /** Number of requirements attached to this html file (any scope). */
  requirementCount: number
  onOpen: (path: string) => void
  onViewRequirements: (path: string, anchor: DOMRect) => void
  onCreateRequirement: (path: string, anchor: DOMRect) => void
  /** Reports preview context (modal/view selector) detected inside this card's iframe. */
  onContextChange?: (
    path: string,
    ctx: { modalContainerSelector: string | null; viewContextKey: string | null }
  ) => void
}

function CanvasPageCardImpl({
  layout,
  pageUrl,
  viewportRef,
  scale,
  isActive,
  requirementCount,
  onOpen,
  onViewRequirements,
  onCreateRequirement,
  onContextChange
}: CanvasPageCardProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const actionBtnRef = useRef<HTMLButtonElement>(null)
  const isVisible = useCardVisibility(wrapperRef, viewportRef)
  const everMountedRef = useRef(false)
  // Once an iframe was mounted (i.e. the card has been visible at least once),
  // keep it mounted so panning back to the card does not trigger a fresh
  // navigation/network round-trip and a flash of empty content.
  const mountIframe = (isVisible || everMountedRef.current) && pageUrl != null
  const isLowZoom = scale < CANVAS_IFRAME_MIN_SCALE

  useEffect(() => {
    if (mountIframe) everMountedRef.current = true
  }, [mountIframe])

  useEffect(() => {
    if (!mountIframe || !onContextChange) return
    const handler = (event: MessageEvent) => {
      const iframe = iframeRef.current
      if (!iframe || event.source !== iframe.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.type !== 'protope-preview-context') return
      const selector =
        typeof data.modalContainerSelector === 'string' && data.modalContainerSelector.trim()
          ? data.modalContainerSelector
          : null
      const viewKey =
        typeof data.viewContextKey === 'string' && data.viewContextKey.trim()
          ? data.viewContextKey
          : null
      onContextChange(layout.info.path, {
        modalContainerSelector: selector,
        viewContextKey: viewKey
      })
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [mountIframe, onContextChange, layout.info.path])

  const handleActionClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const rect = actionBtnRef.current?.getBoundingClientRect()
    if (!rect) return
    if (requirementCount > 0) onViewRequirements(layout.info.path, rect)
    else onCreateRequirement(layout.info.path, rect)
  }

  return (
    <div
      ref={wrapperRef}
      data-canvas-no-pan="true"
      onDoubleClick={(e) => {
        e.stopPropagation()
        onOpen(layout.info.path)
      }}
      style={{
        position: 'absolute',
        left: layout.x,
        top: layout.y,
        width: layout.width,
        height: layout.height
      }}
      className={[
        'rounded-xl overflow-hidden bg-surface-elevated border shadow-soft transition-shadow',
        isActive ? 'border-accent shadow-medium' : 'border-border'
      ].join(' ')}
      title={layout.info.relativePath}
    >
      <div
        className="flex items-center justify-between gap-2 px-3 text-[11px] font-medium text-foreground-muted bg-surface border-b border-border-subtle select-none"
        style={{ height: layout.bodyOffsetY }}
      >
        <span className="truncate flex-1 min-w-0">{layout.info.displayName}</span>
        <button
          ref={actionBtnRef}
          type="button"
          data-canvas-no-pan="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleActionClick}
          className={[
            'shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-medium transition-colors',
            requirementCount > 0
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25'
              : 'bg-border-subtle text-foreground-muted hover:bg-border hover:text-foreground'
          ].join(' ')}
        >
          {requirementCount > 0 ? `查看需求 (${requirementCount})` : '+ 创建需求'}
        </button>
      </div>

      <div
        className="relative bg-white"
        style={{
          width: layout.width,
          height: layout.height - layout.bodyOffsetY,
          // At very small zoom levels skip painting the iframe contents until
          // the user scrolls/zooms back in (browser handles render budget),
          // and isolate paint/layout to keep the canvas responsive.
          contentVisibility: isLowZoom ? 'auto' : 'visible',
          contain: isLowZoom ? 'strict' : undefined,
          containIntrinsicSize: isLowZoom
            ? `${layout.width}px ${layout.height - layout.bodyOffsetY}px`
            : undefined
        }}
      >
        {mountIframe ? (
          <iframe
            ref={iframeRef}
            src={pageUrl ?? undefined}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
            className="w-full h-full border-0 bg-white"
            style={{
              // Block iframe pointer events when zoomed out so canvas pan/zoom
              // is not swallowed by tiny embedded pages.
              pointerEvents: isLowZoom ? 'none' : undefined
            }}
            title={layout.info.displayName}
            loading="lazy"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-foreground-subtle">
            {pageUrl == null ? (
              <span className="text-sm">预览服务未就绪</span>
            ) : (
              <span className="w-5 h-5 border-2 border-border border-t-accent rounded-full animate-spin" />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const CanvasPageCard = memo(CanvasPageCardImpl)
