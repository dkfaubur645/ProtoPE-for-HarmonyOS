import { useMemo, useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import type { RequirementItem, RequirementTargetScope } from '@shared/types/requirements'
import {
  createRequirementFromContext,
  syncDraftToPreviewContext
} from '@shared/requirements/createRequirementFromContext'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { RequirementForm } from '@renderer/components/requirements/RequirementForm'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'

interface CanvasCreateRequirementBubbleProps {
  pagePath: string
  anchor: DOMRect
  /** Auto-detected modal selector from the card's iframe (latest postMessage). */
  detectedModalSelector?: string | null
  /** Auto-detected view context key from the card's iframe (latest postMessage). */
  detectedViewKey?: string | null
  onSaved: (item: RequirementItem) => void
  onClose: () => void
}

type Scope = Exclude<RequirementTargetScope, 'element'>

const BUBBLE_WIDTH = 460
const BUBBLE_MAX_HEIGHT_PX = 600

function placement(anchor: DOMRect, width: number, maxHeight: number) {
  const margin = 12
  const viewportW = window.innerWidth
  const viewportH = window.innerHeight
  const effectiveHeight = Math.min(maxHeight, viewportH - margin * 2)

  let left = anchor.left + anchor.width / 2 - width / 2
  left = Math.min(Math.max(margin, left), viewportW - width - margin)

  let top = anchor.bottom + 8
  if (top + effectiveHeight > viewportH - margin) {
    const altTop = anchor.top - effectiveHeight - 8
    top = altTop >= margin ? altTop : Math.max(margin, viewportH - effectiveHeight - margin)
  }
  return { left, top, width, height: effectiveHeight }
}

const SCOPE_OPTIONS: { value: Scope; label: string }[] = [
  { value: 'page', label: '页面级' },
  { value: 'modal', label: '弹窗级' },
  { value: 'view', label: '模块级' }
]

export function CanvasCreateRequirementBubble({
  pagePath,
  anchor,
  detectedModalSelector,
  detectedViewKey,
  onSaved,
  onClose
}: CanvasCreateRequirementBubbleProps) {
  const ref = useRef<HTMLDivElement>(null)
  const addItem = useRequirementsStore((s) => s.addItem)

  const initialScope: Scope = useMemo(() => {
    if (detectedModalSelector && detectedModalSelector.trim()) return 'modal'
    if (detectedViewKey && detectedViewKey.trim()) return 'view'
    return 'page'
  }, [detectedModalSelector, detectedViewKey])

  const [scope, setScope] = useState<Scope>(initialScope)
  const [modalSelector, setModalSelector] = useState<string>(detectedModalSelector ?? '')
  const [viewKey, setViewKey] = useState<string>(detectedViewKey ?? '')

  const [draft, setDraft] = useState<RequirementItem>(() =>
    createRequirementFromContext({
      pagePath,
      targetScope: initialScope,
      modalContainerSelector:
        initialScope === 'modal' && detectedModalSelector
          ? detectedModalSelector
          : undefined,
      viewContextKey:
        initialScope === 'view' && detectedViewKey ? detectedViewKey : undefined
    })
  )

  // Keep draft's scope/selector fields in sync with the scope picker inputs.
  useEffect(() => {
    setDraft((prev) =>
      syncDraftToPreviewContext(prev, {
        pagePath,
        modalContainerSelector: scope === 'modal' ? modalSelector || null : null,
        viewContextKey: scope === 'view' ? viewKey || null : null
      })
    )
  }, [scope, modalSelector, viewKey, pagePath])

  const pos = placement(anchor, BUBBLE_WIDTH, BUBBLE_MAX_HEIGHT_PX)

  useDismissOnOutsideInteract(ref, onClose)

  const validateBeforeSave = (): string | null => {
    if (scope === 'modal' && !modalSelector.trim()) {
      return '请填写弹窗选择器（如 #login-dialog）'
    }
    if (scope === 'view' && !viewKey.trim()) {
      return '请填写模块标识'
    }
    return null
  }

  const handleSave = () => {
    const normalized: RequirementItem = {
      ...draft,
      name: draft.name.trim() || '未命名需求',
      updatedAt: Date.now()
    }
    addItem(normalized)
    onSaved(normalized)
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 4 }}
      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        width: pos.width,
        height: pos.height,
        zIndex: 230
      }}
      className="rounded-xl border border-border bg-surface-elevated shadow-panel overflow-hidden flex flex-col"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 pt-2.5 pb-2 border-b border-border-subtle bg-surface space-y-2">
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-foreground-muted shrink-0">作用域</span>
          <div className="flex items-center gap-1 ml-1">
            {SCOPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setScope(opt.value)}
                className={[
                  'px-2 py-0.5 text-[11px] rounded-full transition-colors',
                  scope === opt.value
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-border-subtle text-foreground-muted hover:bg-border hover:text-foreground'
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {scope === 'modal' ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-foreground-subtle shrink-0">弹窗选择器</span>
            <input
              value={modalSelector}
              onChange={(e) => setModalSelector(e.target.value)}
              placeholder="#login-dialog 或 .modal.active"
              className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-border bg-surface text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-1 focus:ring-accent"
            />
            {detectedModalSelector && detectedModalSelector !== modalSelector ? (
              <button
                type="button"
                onClick={() => setModalSelector(detectedModalSelector)}
                className="text-[10px] text-accent hover:text-accent/80 shrink-0"
                title={`使用画布卡片检测到的：${detectedModalSelector}`}
              >
                使用检测值
              </button>
            ) : null}
          </div>
        ) : null}

        {scope === 'view' ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-foreground-subtle shrink-0">模块标识</span>
            <input
              value={viewKey}
              onChange={(e) => setViewKey(e.target.value)}
              placeholder="如 data-view=overview"
              className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-border bg-surface text-foreground placeholder:text-foreground-subtle focus:outline-none focus:ring-1 focus:ring-accent"
            />
            {detectedViewKey && detectedViewKey !== viewKey ? (
              <button
                type="button"
                onClick={() => setViewKey(detectedViewKey)}
                className="text-[10px] text-accent hover:text-accent/80 shrink-0"
                title={`使用画布卡片检测到的：${detectedViewKey}`}
              >
                使用检测值
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <RequirementForm
          draft={draft}
          isNew
          baselineAttachments={[]}
          validateBeforeSave={validateBeforeSave}
          onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
          onSave={handleSave}
          onCancel={onClose}
        />
      </div>
    </motion.div>
  )
}
