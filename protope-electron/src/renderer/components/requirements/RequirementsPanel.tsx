import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { resolveEffectivePreviewHtmlPath } from '@renderer/services/preview/previewPath'
import { useIPC } from '@renderer/hooks/useIPC'
import {
  createRequirementFromContext,
  getRequirementScopeLabel,
  isDraftSyncedToPreviewContext,
  resolveRequirementContextScope,
  syncDraftToPreviewContext
} from '@shared/requirements/createRequirementFromContext'
import { focusRequirementInPreview, clearRequirementPreviewHighlight } from '@renderer/services/requirements/requirementHighlight'
import {
  formatRequirementCopyText,
  formatViewContextLabel,
  getRequirementsForPreviewContext,
  requirementMatchesPreviewContext,
  stripMarkdownForSummary
} from '@shared/requirements/utils'
import { downloadRequirementAttachment } from '@renderer/services/requirements/requirementAttachment'
import { openAttachmentInPreview } from '@renderer/services/requirements/requirementAttachmentPreview'
import { randomUUID } from '@renderer/utils/id'
import type { RequirementItem } from '@shared/types/requirements'
import { relativePagePathsEqual } from '@shared/requirements/pagePathMatch'
import { normalizeRequirementMarkdownImages } from '@shared/requirements/requirementMarkdownImages'
import { RequirementForm } from './RequirementForm'
import { RequirementRichContent } from './RequirementRichContent'
import { isPreviewableFile } from '@shared/preview/previewFileKind'
import { joinPath } from '@renderer/components/file-tree/tree-utils'

type PanelView = 'list' | 'form' | 'detail'

function RequirementListItem({
  item,
  active,
  onSelect
}: {
  item: RequirementItem
  active: boolean
  onSelect: () => void
}) {
  const summary = stripMarkdownForSummary(item.description)
  const scopeLabel = getRequirementScopeLabel(item.targetScope)

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`
        w-full text-left px-3 py-2 rounded-lg border transition-colors
        ${active
          ? 'border-accent bg-accent-muted'
          : 'border-border-subtle hover:border-border hover:bg-surface-elevated'}
      `}
    >
      <p className="text-xs font-medium text-foreground truncate">{item.name || '未命名需求'}</p>
      <p className="text-[10px] text-foreground-subtle mt-0.5 truncate">
        {scopeLabel}
        {summary ? ` · ${summary}` : ''}
      </p>
    </button>
  )
}

function RequirementDetailView({ item }: { item: RequirementItem }) {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const setDemoToast = useAppStore((s) => s.setDemoToast)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatRequirementCopyText(item))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setDemoToast({
        id: randomUUID(),
        title: '复制失败',
        message: '无法访问剪贴板'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
    }
  }

  const handleDownload = async (attachmentId: string) => {
    if (!rootPath) return
    const attachment = item.attachments.find((a) => a.id === attachmentId)
    if (!attachment) return

    const ok = await downloadRequirementAttachment(ipc, rootPath, attachment)
    if (!ok) return

    setDemoToast({
      id: randomUUID(),
      title: '下载完成',
      message: attachment.name
    })
    setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
  }

  const handlePreview = (attachmentId: string) => {
    if (!rootPath) return
    const attachment = item.attachments.find((a) => a.id === attachmentId)
    if (!attachment) return

    const opened = openAttachmentInPreview(rootPath, attachment)
    if (!opened) {
      setDemoToast({
        id: randomUUID(),
        title: '无法预览',
        message: '此格式请使用下载后在本地查看'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
    }
  }

  const canPreviewAttachment = (attachmentPath: string) => {
    if (!rootPath) return false
    return isPreviewableFile(joinPath(rootPath, attachmentPath))
  }

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3 min-h-0 space-y-4">
      <div>
        <p className="text-[10px] text-foreground-subtle uppercase tracking-wider mb-1">名称</p>
        <p className="text-sm font-medium text-foreground">{item.name || '未命名需求'}</p>
      </div>

      <div>
        <p className="text-[10px] text-foreground-subtle uppercase tracking-wider mb-1">归属</p>
        <p className="text-xs text-foreground-muted">
          {getRequirementScopeLabel(item.targetScope)}需求
          {item.targetScope === 'element' && item.selector !== 'body' ? ` · ${item.selector}` : ''}
        </p>
      </div>

      <div>
        <p className="text-[10px] text-foreground-subtle uppercase tracking-wider mb-1">需求描述</p>
        <RequirementRichContent item={item} />
      </div>

      {item.attachments.length > 0 ? (
        <div>
          <p className="text-[10px] text-foreground-subtle uppercase tracking-wider mb-1.5">附件</p>
          <ul className="space-y-1">
            {item.attachments.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-surface-elevated
                           border border-border-subtle"
              >
                <span className="text-[11px] text-foreground truncate flex-1 min-w-0">
                  {file.name}
                </span>
                {canPreviewAttachment(file.path) ? (
                  <button
                    type="button"
                    onClick={() => handlePreview(file.id)}
                    className="text-[10px] text-accent hover:text-accent/80 shrink-0"
                  >
                    预览
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleDownload(file.id)}
                  className="text-[10px] text-foreground-subtle hover:text-foreground shrink-0"
                >
                  下载
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void handleCopy()}
        className="w-full px-3 py-2 text-xs rounded-lg border border-border text-foreground-muted
                   hover:text-foreground hover:bg-surface-elevated transition-colors"
      >
        {copied ? '已复制到剪贴板' : '复制需求'}
      </button>
    </div>
  )
}

export function RequirementsPanel({ readOnly = false }: { readOnly?: boolean }) {
  const previewHtmlPath = useAppStore((s) => s.previewHtmlPath)
  const previewModalSelector = useAppStore((s) => s.previewModalSelector)
  const previewViewContextKey = useAppStore((s) => s.previewViewContextKey)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const effectivePreviewPath = useMemo(
    () => resolveEffectivePreviewHtmlPath(previewHtmlPath),
    [previewHtmlPath, activeTabId, tabs]
  )
  const items = useRequirementsStore((s) => s.items)
  const activeItemId = useRequirementsStore((s) => s.activeItemId)
  const setActiveItemId = useRequirementsStore((s) => s.setActiveItemId)
  const addItem = useRequirementsStore((s) => s.addItem)
  const updateItem = useRequirementsStore((s) => s.updateItem)

  const [panelView, setPanelView] = useState<PanelView>('list')
  const [formDraft, setFormDraft] = useState<RequirementItem | null>(null)
  const [isNewDraft, setIsNewDraft] = useState(false)
  const formBaselineAttachmentsRef = useRef<RequirementItem['attachments']>([])

  const visibleItems = useMemo(() => {
    if (!effectivePreviewPath || !rootPath) return []
    return getRequirementsForPreviewContext(
      items,
      effectivePreviewPath,
      previewModalSelector,
      previewViewContextKey,
      (a, b) => relativePagePathsEqual(a, b, rootPath)
    )
  }, [effectivePreviewPath, previewModalSelector, previewViewContextKey, items, rootPath])

  const activeItem = useMemo(
    () => (activeItemId ? items.find((item) => item.id === activeItemId) ?? null : null),
    [items, activeItemId]
  )

  const previewContextRef = useRef({
    path: effectivePreviewPath,
    modal: previewModalSelector,
    view: previewViewContextKey
  })

  useEffect(() => {
    const prev = previewContextRef.current
    const contextChanged =
      prev.path !== effectivePreviewPath ||
      prev.modal !== previewModalSelector ||
      prev.view !== previewViewContextKey

    previewContextRef.current = {
      path: effectivePreviewPath,
      modal: previewModalSelector,
      view: previewViewContextKey
    }

    if (!contextChanged) return

    if (panelView === 'form' && isNewDraft) return

    if (activeItemId) {
      const item = useRequirementsStore.getState().items.find((entry) => entry.id === activeItemId)
      if (
        item &&
        !requirementMatchesPreviewContext(item, previewModalSelector, previewViewContextKey)
      ) {
        setActiveItemId(null)
        setPanelView('list')
        setFormDraft(null)
      }
    }
  }, [
    activeItemId,
    effectivePreviewPath,
    isNewDraft,
    panelView,
    previewModalSelector,
    previewViewContextKey,
    setActiveItemId
  ])

  useEffect(() => {
    if (panelView !== 'form' || !isNewDraft || !effectivePreviewPath) {
      return
    }

    const preview = {
      pagePath: effectivePreviewPath,
      modalContainerSelector: previewModalSelector,
      viewContextKey: previewViewContextKey
    }

    setFormDraft((draft) => {
      if (!draft) return draft
      if (isDraftSyncedToPreviewContext(draft, preview)) return draft
      return syncDraftToPreviewContext(draft, preview)
    })
  }, [
    effectivePreviewPath,
    isNewDraft,
    panelView,
    previewModalSelector,
    previewViewContextKey
  ])

  const previewContextSnapshot = useMemo(
    () =>
      effectivePreviewPath
        ? {
            pagePath: effectivePreviewPath,
            modalContainerSelector: previewModalSelector,
            viewContextKey: previewViewContextKey
          }
        : null,
    [effectivePreviewPath, previewModalSelector, previewViewContextKey]
  )

  const contextScope = resolveRequirementContextScope(
    previewModalSelector,
    previewViewContextKey
  )
  const scopeLabel = getRequirementScopeLabel(contextScope)

  const handleAddRequirement = () => {
    if (!effectivePreviewPath) return
    const draft = createRequirementFromContext({
      pagePath: effectivePreviewPath,
      targetScope: contextScope,
      modalContainerSelector: previewModalSelector?.trim() || undefined,
      viewContextKey: previewViewContextKey?.trim() || undefined
    })
    setFormDraft(draft)
    setIsNewDraft(true)
    formBaselineAttachmentsRef.current = []
    setPanelView('form')
    setActiveItemId(null)
  }

  const handleSelectRequirement = (item: RequirementItem) => {
    setActiveItemId(item.id)
    if (readOnly) {
      setPanelView('detail')
      clearRequirementPreviewHighlight()
      return
    }
    setFormDraft({ ...item })
    setIsNewDraft(false)
    formBaselineAttachmentsRef.current = item.attachments.map((a) => ({ ...a }))
    setPanelView('form')
    if (item.targetScope === 'element') {
      focusRequirementInPreview(item, { allowNavigation: false })
    }
  }

  const handleBackToList = () => {
    setActiveItemId(null)
    setPanelView('list')
    setFormDraft(null)
    clearRequirementPreviewHighlight()
  }

  const handleCancelForm = () => {
    setFormDraft(null)
    setIsNewDraft(false)
    formBaselineAttachmentsRef.current = []
    setPanelView('list')
  }

  const validateDraftScope = (): string | null => {
    if (!formDraft || !effectivePreviewPath || !rootPath || !previewContextSnapshot) {
      return '无法保存需求'
    }

    const draftToValidate = isNewDraft
      ? syncDraftToPreviewContext(formDraft, previewContextSnapshot)
      : formDraft

    if (!relativePagePathsEqual(draftToValidate.pagePath, effectivePreviewPath, rootPath)) {
      return '预览页面已切换，请取消后重新添加'
    }
    if (
      !requirementMatchesPreviewContext(
        draftToValidate,
        previewModalSelector,
        previewViewContextKey
      )
    ) {
      return '预览上下文已变化，请取消后重新添加'
    }
    return null
  }

  const resolveDraftForPersist = (draft: RequirementItem): RequirementItem => {
    if (!isNewDraft || !previewContextSnapshot) return draft
    return syncDraftToPreviewContext(draft, previewContextSnapshot)
  }

  const handleSaveForm = () => {
    if (!formDraft) return
    commitDraftToStore(buildNormalizedFormDraft(resolveDraftForPersist(formDraft)))
    setFormDraft(null)
    setIsNewDraft(false)
    formBaselineAttachmentsRef.current = []
    setPanelView('list')
  }

  const buildNormalizedFormDraft = (draft: RequirementItem): RequirementItem => ({
    ...draft,
    description: normalizeRequirementMarkdownImages(draft.description)
  })

  const commitDraftToStore = (normalizedDraft: RequirementItem) => {
    if (isNewDraft) {
      addItem(normalizedDraft)
      setIsNewDraft(false)
      setActiveItemId(normalizedDraft.id)
    } else {
      updateItem(normalizedDraft.id, {
        name: normalizedDraft.name,
        description: normalizedDraft.description,
        descriptionFormat: normalizedDraft.descriptionFormat,
        attachments: normalizedDraft.attachments
      })
      setActiveItemId(normalizedDraft.id)
    }
    setFormDraft(normalizedDraft)
    formBaselineAttachmentsRef.current = normalizedDraft.attachments.map((attachment) => ({
      ...attachment
    }))
  }

  const handleFlushDraft = (normalizedDraft: RequirementItem) => {
    commitDraftToStore(buildNormalizedFormDraft(resolveDraftForPersist(normalizedDraft)))
  }

  const previewFileName = effectivePreviewPath?.split(/[/\\]/).pop()
  const viewContextLabel = formatViewContextLabel(previewViewContextKey)
  const contextLabel = previewModalSelector ? '当前弹窗' : viewContextLabel ? '当前模块' : '当前页面'
  const contextHint = previewModalSelector
    ? previewModalSelector
    : viewContextLabel ?? previewFileName

  if (panelView === 'form' && formDraft && !readOnly) {
    return (
      <div className="flex flex-col h-full bg-surface">
        <RequirementForm
          draft={formDraft}
          isNew={isNewDraft}
          baselineAttachments={formBaselineAttachmentsRef.current}
          validateBeforeSave={validateDraftScope}
          onChange={(patch) => setFormDraft((prev) => (prev ? { ...prev, ...patch } : prev))}
          onSave={handleSaveForm}
          onFlush={handleFlushDraft}
          onCancel={handleCancelForm}
        />
      </div>
    )
  }

  if (readOnly && panelView === 'detail' && activeItem) {
    return (
      <div className="flex flex-col h-full bg-surface">
        <div className="panel-header gap-2 shrink-0">
          <button
            type="button"
            onClick={handleBackToList}
            className="flex items-center gap-1 text-[11px] text-foreground-muted hover:text-foreground
                       transition-colors shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            返回
          </button>
          <span className="text-xs font-medium text-foreground truncate flex-1 min-w-0">
            {activeItem.name || '未命名需求'}
          </span>
        </div>

        <RequirementDetailView item={activeItem} />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="panel-header justify-between gap-2">
        <span className="text-[10px] font-semibold text-foreground-subtle uppercase tracking-wider">
          需求
        </span>
        <div className="flex items-center gap-2 min-w-0">
          {contextHint ? (
            <span className="text-[10px] text-foreground-subtle truncate max-w-[120px]" title={contextHint}>
              {contextLabel} · {previewModalSelector ? '弹窗' : viewContextLabel ?? previewFileName}
            </span>
          ) : null}
          {!readOnly && effectivePreviewPath ? (
            <button
              type="button"
              onClick={handleAddRequirement}
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border border-accent/40
                         text-accent hover:bg-accent/10 transition-colors shrink-0"
            >
              添加需求
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 min-h-0 space-y-3">
        <section>
          <h3 className="text-xs font-medium text-foreground mb-2">
            {contextLabel}需求
            {visibleItems.length > 0 ? (
              <span className="text-foreground-subtle font-normal ml-1">({visibleItems.length})</span>
            ) : null}
          </h3>

          {!effectivePreviewPath ? (
            <p className="text-[11px] text-foreground-subtle leading-relaxed">
              在资源管理器中打开 HTML 页面以查看需求
            </p>
          ) : visibleItems.length === 0 ? (
            <p className="text-[11px] text-foreground-subtle leading-relaxed">
              {readOnly
                ? '当前上下文暂无需求'
                : `当前${scopeLabel}暂无需求，点击「添加需求」创建`}
            </p>
          ) : (
            <div className="space-y-1.5">
              {visibleItems.map((item) => (
                <RequirementListItem
                  key={item.id}
                  item={item}
                  active={item.id === activeItemId}
                  onSelect={() => handleSelectRequirement(item)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
