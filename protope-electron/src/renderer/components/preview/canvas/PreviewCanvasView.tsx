import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'
import { collectProjectHtmlFiles } from '@renderer/services/preview/collectProjectHtmlFiles'
import { relativePagePathsEqual } from '@shared/requirements/pagePathMatch'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import type { RequirementItem } from '@shared/types/requirements'
import { CanvasPageCard } from './CanvasPageCard'
import { CanvasToolbar } from './CanvasToolbar'
import { CanvasRequirementListBubble } from './CanvasRequirementListBubble'
import { CanvasCreateRequirementBubble } from './CanvasCreateRequirementBubble'
import { useCanvasLayout } from './useCanvasLayout'
import { useCanvasTransform } from './useCanvasTransform'
import { CANVAS_ZOOM_STEP } from './canvasConstants'
import { RequirementDetailBubbleHost } from '@renderer/components/requirements/RequirementDetailBubble'

interface CardPreviewContext {
  modalContainerSelector: string | null
  viewContextKey: string | null
}

type CanvasBubbleState =
  | { kind: 'list'; cardPath: string; anchor: DOMRect }
  | { kind: 'detail'; requirementId: string; pos: { x: number; y: number } }
  | {
      kind: 'create'
      cardPath: string
      anchor: DOMRect
      detectedContext: CardPreviewContext
    }
  | null

export function PreviewCanvasView() {
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const tree = useFileTreeStore((s) => s.tree)
  const htmlDisplayNames = useFileTreeStore((s) => s.htmlDisplayNames)
  const previewHtmlPath = useAppStore((s) => s.previewHtmlPath)
  const setPreviewViewMode = useAppStore((s) => s.setPreviewViewMode)
  const previewKey = useAppStore((s) => s.previewKey)
  const previewViewMode = useAppStore((s) => s.previewViewMode)
  const requirementItems = useRequirementsStore((s) => s.items)
  const { info: previewServerInfo } = usePreviewServer(rootPath)

  const viewportRef = useRef<HTMLDivElement>(null)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [bubble, setBubble] = useState<CanvasBubbleState>(null)
  /** Tracks latest preview context broadcast by each card's iframe. */
  const cardContextRef = useRef<Map<string, CardPreviewContext>>(new Map())

  const htmlInfos = useMemo(
    () => collectProjectHtmlFiles(tree, rootPath, htmlDisplayNames),
    [tree, rootPath, htmlDisplayNames]
  )
  const layout = useCanvasLayout(htmlInfos)

  const transform = useCanvasTransform({
    viewportRef,
    contentWidth: layout.totalWidth,
    contentHeight: layout.totalHeight
  })
  const {
    fitToScreen,
    resetView,
    zoomBy,
    zoomByWheel,
    focusRect,
    transform: t,
    isDragging,
    isZooming,
    bind
  } = transform

  const requirementsByPath = useMemo(() => {
    if (!rootPath) return new Map<string, RequirementItem[]>()
    const map = new Map<string, RequirementItem[]>()
    for (const card of htmlInfos) {
      const matched = requirementItems.filter((item) =>
        relativePagePathsEqual(item.pagePath, card.path, rootPath)
      )
      if (matched.length > 0) map.set(card.path, matched)
    }
    return map
  }, [htmlInfos, requirementItems, rootPath])

  const hasFitOnEnterRef = useRef(false)
  useEffect(() => {
    if (previewViewMode !== 'canvas') {
      hasFitOnEnterRef.current = false
      return
    }
    if (hasFitOnEnterRef.current) return
    if (layout.totalWidth === 0) return
    const id = window.requestAnimationFrame(() => {
      fitToScreen()
      hasFitOnEnterRef.current = true
    })
    return () => window.cancelAnimationFrame(id)
  }, [previewViewMode, layout.totalWidth, layout.totalHeight, fitToScreen])

  // Focus the active card whenever previewHtmlPath changes in canvas mode.
  // Skips the very first focus pass (handled by fitToScreen above).
  const lastFocusedPathRef = useRef<string | null>(null)
  useEffect(() => {
    if (previewViewMode !== 'canvas') {
      lastFocusedPathRef.current = null
      return
    }
    if (!previewHtmlPath || layout.cards.length === 0) return
    const card = layout.cards.find((c) => pathsEqual(c.info.path, previewHtmlPath))
    if (!card) return
    if (lastFocusedPathRef.current === card.info.path) return

    // Wait for initial fitToScreen to land before redirecting focus to a card.
    if (!hasFitOnEnterRef.current) return

    lastFocusedPathRef.current = card.info.path
    const id = window.requestAnimationFrame(() => {
      focusRect(
        { x: card.x, y: card.y, width: card.width, height: card.height },
        { padding: 56, maxScale: 1, animated: true }
      )
    })
    return () => window.cancelAnimationFrame(id)
  }, [previewViewMode, previewHtmlPath, layout.cards, focusRect])

  useEffect(() => {
    if (previewViewMode !== 'canvas') return
    const handler = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (meta && e.key === '0') {
        e.preventDefault()
        resetView()
      } else if (meta && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        zoomBy(CANVAS_ZOOM_STEP, undefined, undefined, { animated: true })
      } else if (meta && e.key === '-') {
        e.preventDefault()
        zoomBy(1 / CANVAS_ZOOM_STEP, undefined, undefined, { animated: true })
      } else if (e.key === 'Escape') {
        if (bubble) {
          setBubble(null)
          return
        }
        e.preventDefault()
        setPreviewViewMode('page')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [previewViewMode, resetView, setPreviewViewMode, zoomBy, bubble])

  // Track Space key for pan overlay (works even when iframe has focus).
  useEffect(() => {
    if (previewViewMode !== 'canvas') {
      setSpaceHeld(false)
      return
    }
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      const active = document.activeElement as HTMLElement | null
      if (active) {
        const tag = active.tagName.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || active.isContentEditable) return
      }
      e.preventDefault()
      setSpaceHeld(true)
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      setSpaceHeld(false)
    }
    const blur = () => setSpaceHeld(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [previewViewMode])

  // Native wheel listener (capture phase) so we can intercept events that
  // would otherwise be swallowed by iframes hosted inside the canvas.
  useEffect(() => {
    const node = viewportRef.current
    if (!node || previewViewMode !== 'canvas') return
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomByWheel(e.deltaY, e.clientX, e.clientY)
      }
      // Plain wheel keeps default behaviour so the iframe scrolls naturally.
    }
    node.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => node.removeEventListener('wheel', onWheel, { capture: true } as EventListenerOptions)
  }, [previewViewMode, zoomByWheel])

  // Cards' iframes forward ctrl/meta-wheel events here so zoom still works
  // when the cursor is over a page card (iframe captures wheel internally).
  useEffect(() => {
    if (previewViewMode !== 'canvas') return
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; deltaY?: number; parentClientX?: number; parentClientY?: number }
        | null
      if (!data || data.type !== 'protope-canvas-wheel-zoom') return
      if (typeof data.deltaY !== 'number') return
      if (typeof data.parentClientX !== 'number' || typeof data.parentClientY !== 'number') return
      zoomByWheel(data.deltaY, data.parentClientX, data.parentClientY)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [previewViewMode, zoomByWheel])

  const handleOpenCard = useCallback(
    (path: string) => {
      useAppStore.getState().setPreviewTarget(path, '')
      usePreviewTabsStore.getState().openFile(path)
      setPreviewViewMode('page')
    },
    [setPreviewViewMode]
  )

  const handleViewRequirements = useCallback(
    (cardPath: string, anchor: DOMRect) => {
      setBubble({ kind: 'list', cardPath, anchor })
    },
    []
  )

  const handleCreateRequirement = useCallback(
    (cardPath: string, anchor: DOMRect) => {
      const ctx = cardContextRef.current.get(cardPath) ?? {
        modalContainerSelector: null,
        viewContextKey: null
      }
      setBubble({ kind: 'create', cardPath, anchor, detectedContext: ctx })
    },
    []
  )

  const handleCardContextChange = useCallback(
    (cardPath: string, ctx: CardPreviewContext) => {
      cardContextRef.current.set(cardPath, ctx)
    },
    []
  )

  const handleSelectRequirement = useCallback((item: RequirementItem) => {
    setBubble({
      kind: 'detail',
      requirementId: item.id,
      pos: { x: window.innerWidth / 2 - 144, y: 120 }
    })
  }, [])

  const handleSaved = useCallback((item: RequirementItem) => {
    setBubble({
      kind: 'detail',
      requirementId: item.id,
      pos: { x: window.innerWidth / 2 - 144, y: 120 }
    })
  }, [])

  const renderCards = htmlInfos.length > 0 && previewServerInfo != null && rootPath != null

  return (
    <div
      ref={viewportRef}
      className="absolute inset-0 overflow-hidden bg-surface select-none touch-none cursor-grab"
      data-canvas-viewport
      data-dragging={isDragging ? 'true' : 'false'}
      data-zooming={isZooming ? 'true' : 'false'}
      style={{ cursor: isDragging ? 'grabbing' : spaceHeld ? 'grab' : 'grab' }}
      onPointerDown={bind.onPointerDown}
      onPointerMove={bind.onPointerMove}
      onPointerUp={bind.onPointerUp}
      onPointerLeave={bind.onPointerLeave}
    >
      <CanvasToolbar
        scale={t.scale}
        pageCount={htmlInfos.length}
        onZoomIn={() => zoomBy(CANVAS_ZOOM_STEP, undefined, undefined, { animated: true })}
        onZoomOut={() => zoomBy(1 / CANVAS_ZOOM_STEP, undefined, undefined, { animated: true })}
        onReset={resetView}
        onFit={() => fitToScreen()}
      />

      {htmlInfos.length === 0 ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 pointer-events-none">
          <div className="text-4xl mb-4 opacity-40">▦</div>
          <h3 className="text-sm font-medium text-foreground-muted mb-1">画布暂无页面</h3>
          <p className="text-xs text-foreground-subtle max-w-xs">
            在资源管理器中创建 HTML 文件，或通过 AI 生成原型页面，画布将自动平铺展示。
          </p>
        </div>
      ) : null}

      {renderCards ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: layout.totalWidth,
            height: layout.totalHeight,
            transform: `translate3d(${t.x}px, ${t.y}px, 0) scale(${t.scale})`,
            transformOrigin: '0 0',
            willChange: 'transform'
          }}
        >
          {layout.cards.map((card) => (
            <CanvasPageCard
              key={card.info.path}
              layout={card}
              pageUrl={buildPreviewPageUrl(
                previewServerInfo!.baseUrl,
                rootPath!,
                card.info.path,
                previewKey
              )}
              viewportRef={viewportRef}
              scale={t.scale}
              isActive={Boolean(previewHtmlPath && pathsEqual(previewHtmlPath, card.info.path))}
              requirementCount={requirementsByPath.get(card.info.path)?.length ?? 0}
              onOpen={handleOpenCard}
              onViewRequirements={handleViewRequirements}
              onCreateRequirement={handleCreateRequirement}
              onContextChange={handleCardContextChange}
            />
          ))}
        </div>
      ) : null}

      {/* Space-held pan overlay — sits on top of iframes so dragging works anywhere. */}
      {spaceHeld ? (
        <div
          className="absolute inset-0 z-40"
          style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
          onPointerDown={bind.onPointerDown}
          onPointerMove={bind.onPointerMove}
          onPointerUp={bind.onPointerUp}
          onPointerLeave={bind.onPointerLeave}
        />
      ) : null}

      <AnimatePresence>
        {bubble?.kind === 'list' ? (
          <CanvasRequirementListBubble
            key={`list-${bubble.cardPath}`}
            items={requirementsByPath.get(bubble.cardPath) ?? []}
            anchor={bubble.anchor}
            onSelect={handleSelectRequirement}
            onCreate={() => {
              const ctx = cardContextRef.current.get(bubble.cardPath) ?? {
                modalContainerSelector: null,
                viewContextKey: null
              }
              setBubble({
                kind: 'create',
                cardPath: bubble.cardPath,
                anchor: bubble.anchor,
                detectedContext: ctx
              })
            }}
            onClose={() => setBubble(null)}
          />
        ) : null}

        {bubble?.kind === 'create' ? (
          <CanvasCreateRequirementBubble
            key={`create-${bubble.cardPath}`}
            pagePath={bubble.cardPath}
            anchor={bubble.anchor}
            detectedModalSelector={bubble.detectedContext.modalContainerSelector}
            detectedViewKey={bubble.detectedContext.viewContextKey}
            onSaved={handleSaved}
            onClose={() => setBubble(null)}
          />
        ) : null}
      </AnimatePresence>

      <RequirementDetailBubbleHost
        requirementId={bubble?.kind === 'detail' ? bubble.requirementId : null}
        position={bubble?.kind === 'detail' ? bubble.pos : null}
        items={requirementItems}
        onClose={() => setBubble(null)}
      />

      <style>{`
        [data-canvas-viewport][data-dragging='true'] iframe,
        [data-canvas-viewport][data-zooming='true'] iframe {
          pointer-events: none;
        }
      `}</style>
    </div>
  )
}