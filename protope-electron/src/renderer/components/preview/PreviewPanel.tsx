import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useHtmlPreview } from '@renderer/hooks/useHtmlPreview'
import { attachElementToChat } from '@renderer/services/chat/chatAttachments'
import { clearRequirementPreviewHighlight } from '@renderer/services/requirements/requirementHighlight'
import { RequirementDetailBubbleHost } from '@renderer/components/requirements/RequirementDetailBubble'
import { PreviewFrame } from './PreviewFrame'
import { PreviewTabBar } from './PreviewTabBar'
import { AssetPreviewView } from './AssetPreviewView'
import { MarkdownDocumentView } from './MarkdownDocumentView'
import { DiagramReadOnlyView } from '@renderer/modules/diagram/DiagramReadOnlyView'
import { SelectElementToggle } from './SelectElementToggle'
import { FloatingViewSwitcher } from './FloatingViewSwitcher'
import { PreviewCanvasView } from './canvas/PreviewCanvasView'
import { refreshPreviewArea } from '@renderer/services/preview/refreshPreviewArea'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { getPreviewFileKind } from '@shared/preview/previewFileKind'
import type { PreviewElementContext } from '@shared/preview/previewRuntime'

interface PreviewContextMenuState {
  x: number
  y: number
  element: PreviewElementContext
}

export function PreviewPanel() {
  const activeViewTab = useAppStore((s) => s.activeViewTab)
  const previewHtmlPathFromStore = useAppStore((s) => s.previewHtmlPath)
  const selectElementMode = useAppStore((s) => s.selectElementMode)
  const toggleSelectElementMode = useAppStore((s) => s.toggleSelectElementMode)
  const previewViewMode = useAppStore((s) => s.previewViewMode)
  const requirementItems = useRequirementsStore((s) => s.items)
  const previewTabs = usePreviewTabsStore((s) => s.tabs)
  const activePreviewTabId = usePreviewTabsStore((s) => s.activeTabId)
  const { previewHtml, previewPageUrl, loading, error, previewHtmlPath } = useHtmlPreview()
  const [contextMenu, setContextMenu] = useState<PreviewContextMenuState | null>(null)
  const [requirementBubble, setRequirementBubble] = useState<{
    id: string
    x: number
    y: number
  } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const isRequirementsMode = activeViewTab === 'requirements'
  const isCreateMode = activeViewTab === 'create'
  const isPreviewMode = activeViewTab === 'preview'

  const activePreviewTab = useMemo(
    () => previewTabs.find((tab) => tab.id === activePreviewTabId) ?? null,
    [previewTabs, activePreviewTabId]
  )

  const showHtmlPreview = !activePreviewTab || activePreviewTab.kind === 'html'
  const showMarkdownPreview = activePreviewTab?.kind === 'markdown'
  const showDiagramPreview = activePreviewTab?.kind === 'diagram'
  const showAssetPreview = !showHtmlPreview && !showMarkdownPreview && !showDiagramPreview && activePreviewTab != null

  useEffect(() => {
    if (!showHtmlPreview) {
      clearRequirementPreviewHighlight()
    }
  }, [showHtmlPreview])

  useEffect(() => {
    if (
      previewHtmlPathFromStore &&
      getPreviewFileKind(previewHtmlPathFromStore) === 'html' &&
      !previewTabs.some((tab) => pathsEqual(tab.path, previewHtmlPathFromStore))
    ) {
      usePreviewTabsStore.getState().openFile(previewHtmlPathFromStore)
    }
  }, [previewHtmlPathFromStore, previewTabs])

  useEffect(() => {
    if (!isPreviewMode) {
      setRequirementBubble(null)
    }
  }, [isPreviewMode])

  useEffect(() => {
    if (!contextMenu) return

    const close = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (menuRef.current?.contains(target)) return
      setContextMenu(null)
    }

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setContextMenu(null)
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', close)
    }, 0)

    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])

  const previewFileName = previewHtmlPath?.split(/[/\\]/).pop()
  const previewReady = Boolean(previewPageUrl || previewHtml)
  const showInitialLoading = showHtmlPreview && loading && !previewReady
  const hasPreviewTabs = previewTabs.length > 0

  const panelTitle =
    activeViewTab === 'requirements'
      ? '需求标注'
      : activeViewTab === 'preview'
        ? '预览'
        : '创建'

  return (
    <div className="flex flex-col h-full bg-surface">
      {!isPreviewMode && !hasPreviewTabs ? (
        <div className="panel-header justify-between gap-2">
          <span className="text-xs font-medium text-foreground-muted uppercase tracking-wider">
            {panelTitle}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            {previewFileName ? (
              <span className="text-[10px] text-foreground-subtle truncate max-w-[60%]">
                {previewFileName}
              </span>
            ) : null}
            {showHtmlPreview ? <FloatingViewSwitcher /> : null}
            {isCreateMode ? (
              <SelectElementToggle
                active={selectElementMode}
                onClick={toggleSelectElementMode}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {hasPreviewTabs ? (
        <PreviewTabBar
          showSelectElement={isCreateMode}
          selectElementActive={selectElementMode}
          onToggleSelectElement={toggleSelectElementMode}
          showViewSwitcher={showHtmlPreview}
        />
      ) : null}

      <div className="flex-1 relative min-h-0">
        {previewReady ? (
          <div
            className={
              showHtmlPreview
                ? 'absolute inset-0'
                : 'absolute inset-0 invisible pointer-events-none overflow-hidden'
            }
            aria-hidden={!showHtmlPreview}
          >
            <PreviewFrame
              html={previewHtml}
              previewPageUrl={previewPageUrl}
              htmlPath={previewHtmlPath}
              onElementContextMenu={(element, screenPosition) => {
                setRequirementBubble(null)
                setContextMenu({
                  x: screenPosition.x,
                  y: screenPosition.y,
                  element
                })
              }}
              onElementSelect={(element) => {
                attachElementToChat(element)
              }}
              onRequirementOpen={(requirementId, screenPosition) => {
                setContextMenu(null)
                setRequirementBubble({
                  id: requirementId,
                  x: screenPosition.x,
                  y: screenPosition.y
                })
              }}
              onRequirementDismiss={() => setRequirementBubble(null)}
              onPreviewBlankClick={() => setContextMenu(null)}
              activeRequirementBubbleId={requirementBubble?.id ?? null}
            />
          </div>
        ) : null}

        {!showHtmlPreview && showAssetPreview && activePreviewTab ? (
          <div className="absolute inset-0 z-10">
            <AssetPreviewView tab={activePreviewTab} />
          </div>
        ) : null}

        {showMarkdownPreview && activePreviewTab ? (
          <div className="absolute inset-0 z-10">
            <MarkdownDocumentView tab={activePreviewTab} />
          </div>
        ) : null}

        {showDiagramPreview && activePreviewTab ? (
          <div className="absolute inset-0 z-10">
            <DiagramReadOnlyView filePath={activePreviewTab.path} />
          </div>
        ) : null}
        {showHtmlPreview && showInitialLoading ? (
          <div className="flex items-center justify-center h-full">
            <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : null}

        {!previewReady && !showInitialLoading && (showHtmlPreview || !activePreviewTab) ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="text-4xl mb-4 opacity-40">👁</div>
            <h3 className="text-sm font-medium text-foreground-muted mb-1">
              {error ? '预览失败' : '暂无预览'}
            </h3>
            <p className="text-xs text-foreground-subtle max-w-xs">
              {error ??
                '双击资源管理器中的 HTML、PDF、图片或视频文件，或通过 AI 生成后在此预览'}
            </p>
          </div>
        ) : null}

        {showHtmlPreview && previewViewMode === 'canvas' ? (
          <PreviewCanvasView />
        ) : null}
      </div>

      <RequirementDetailBubbleHost
        requirementId={requirementBubble?.id ?? null}
        position={
          requirementBubble ? { x: requirementBubble.x, y: requirementBubble.y } : null
        }
        items={requirementItems}
        onClose={() => setRequirementBubble(null)}
      />

      <AnimatePresence>
        {contextMenu ? (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            className="fixed z-[200] min-w-[132px] py-1 rounded-lg
                       bg-surface-elevated border border-border shadow-panel backdrop-blur-xl"
            onMouseDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <button
              type="button"
              onClick={() => {
                const store = useAppStore.getState()
                if (contextMenu.element.modalContainerSelector) {
                  store.setPreviewModalSelector(contextMenu.element.modalContainerSelector)
                } else if (contextMenu.element.viewContextKey) {
                  store.setPreviewViewContextKey(contextMenu.element.viewContextKey)
                  store.setPreviewModalSelector(null)
                }
                refreshPreviewArea()
                setContextMenu(null)
              }}
              className="w-full px-2 py-1.5 text-left text-xs text-foreground hover:bg-border-subtle transition-colors whitespace-nowrap"
            >
              刷新页面
            </button>
            {isCreateMode ? (
              <button
                type="button"
                onClick={() => {
                  attachElementToChat(contextMenu.element)
                  setContextMenu(null)
                }}
                className="w-full px-2 py-1.5 text-left text-xs text-foreground hover:bg-border-subtle transition-colors whitespace-nowrap"
              >
                将元素添加到对话
              </button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
