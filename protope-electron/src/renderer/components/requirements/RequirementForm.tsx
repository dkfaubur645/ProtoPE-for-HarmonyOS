import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import {
  addRequirementAttachment,
  addRequirementAttachmentFromFile,
  removeRequirementAttachment
} from '@renderer/services/requirements/requirementsPersistence'
import { openAttachmentInPreview } from '@renderer/services/requirements/requirementAttachmentPreview'
import { isPreviewableFile } from '@shared/preview/previewFileKind'
import { runRequirementAiAction } from '@renderer/services/requirements/requirementAiStream'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'
import { joinPath } from '@renderer/components/file-tree/tree-utils'
import { randomUUID } from '@renderer/utils/id'
import { getRequirementScopeLabel } from '@shared/requirements/createRequirementFromContext'
import {
  normalizeRequirementMarkdownImages,
  toRequirementImageMarkdownRef
} from '@shared/requirements/requirementMarkdownImages'
import {
  joinDescriptionWithTable,
  splitDescriptionWithTable
} from '@shared/requirements/requirementTableMarkdown'
import type { RequirementAttachment, RequirementItem } from '@shared/types/requirements'
import { RequirementRichEditor } from './RequirementRichEditor'
import { RequirementTableEditor } from './RequirementTableEditor'
import {
  registerRequirementDraftFlushHandler
} from '@renderer/services/requirements/requirementDraftFlush'

interface AiUndoSnapshot {
  description: string
  descriptionFormat: RequirementItem['descriptionFormat']
}

interface RequirementFormProps {
  draft: RequirementItem
  isNew: boolean
  baselineAttachments?: RequirementAttachment[]
  validateBeforeSave?: () => string | null
  onChange: (patch: Partial<RequirementItem>) => void
  onSave: () => void
  onFlush?: (normalized: RequirementItem) => void
  onCancel: () => void
}

export function RequirementForm({
  draft,
  isNew,
  baselineAttachments = [],
  validateBeforeSave,
  onChange,
  onSave,
  onFlush,
  onCancel
}: RequirementFormProps) {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const setDemoToast = useAppStore((s) => s.setDemoToast)
  const removeItem = useRequirementsStore((s) => s.removeItem)
  const { info: previewServerInfo } = usePreviewServer(rootPath)

  const [aiLoading, setAiLoading] = useState(false)
  const aiLoadingRef = useRef(false)
  const [polishOverlayPhase, setPolishOverlayPhase] = useState<'hidden' | 'active' | 'fading'>('hidden')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<AiUndoSnapshot | null>(null)
  const splitContent = useMemo(
    () => splitDescriptionWithTable(draft.description),
    [draft.description]
  )
  const [prose, setProse] = useState(splitContent.prose)
  const [tableData, setTableData] = useState<string[][] | null>(splitContent.table)

  useEffect(() => {
    const next = splitDescriptionWithTable(draft.description)
    setProse(next.prose)
    setTableData(next.table)
  }, [draft.description, draft.id])

  const sessionAddedRef = useRef<RequirementAttachment[]>([])
  const pendingRemovedRef = useRef<Set<string>>(new Set())
  const draftIdRef = useRef(draft.id)

  useEffect(() => {
    if (draftIdRef.current === draft.id) return
    draftIdRef.current = draft.id
    sessionAddedRef.current = []
    pendingRemovedRef.current = new Set()
    setAiUndoSnapshot(null)
  }, [draft.id])

  const proseRef = useRef(prose)
  const tableDataRef = useRef(tableData)

  useEffect(() => {
    proseRef.current = prose
  }, [prose])

  useEffect(() => {
    tableDataRef.current = tableData
  }, [tableData])

  const buildNormalizedDraft = useCallback((): RequirementItem => {
    return {
      ...draft,
      description: joinDescriptionWithTable(
        normalizeRequirementMarkdownImages(proseRef.current),
        tableDataRef.current
      ),
      descriptionFormat: 'markdown'
    }
  }, [draft])

  const commitAttachmentChanges = useCallback(async () => {
    if (!rootPath || isNew) return

    for (const attachmentId of pendingRemovedRef.current) {
      const target = baselineAttachments.find((a) => a.id === attachmentId)
      if (target) {
        await removeRequirementAttachment(ipc, rootPath, target.path)
      }
    }
    pendingRemovedRef.current.clear()
    sessionAddedRef.current = []
  }, [baselineAttachments, ipc, isNew, rootPath])

  const commitDraft = useCallback(async (): Promise<boolean> => {
    const normalizedDraft = buildNormalizedDraft()
    await commitAttachmentChanges()
    onFlush?.(normalizedDraft)
    return true
  }, [buildNormalizedDraft, commitAttachmentChanges, onFlush])

  useEffect(() => {
    if (!onFlush) {
      registerRequirementDraftFlushHandler(null)
      return
    }

    registerRequirementDraftFlushHandler(async () => commitDraft())
    return () => registerRequirementDraftFlushHandler(null)
  }, [commitDraft, onFlush])

  const scopeLabel = getRequirementScopeLabel(draft.targetScope)

  const handlePreviewAttachment = (attachmentPath: string) => {
    if (!rootPath) return
    const attachment = draft.attachments.find((a) => a.path === attachmentPath)
    if (!attachment) return
    const opened = openAttachmentInPreview(rootPath, attachment)
    if (!opened) {
      showToast('无法预览', '此格式请使用下载后在本地查看')
    }
  }

  const canPreviewAttachment = (attachmentPath: string) => {
    if (!rootPath) return false
    return isPreviewableFile(joinPath(rootPath, attachmentPath))
  }

  const showToast = useCallback((title: string, message: string) => {
    setDemoToast({ id: randomUUID(), title, message })
    window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
  }, [setDemoToast])

  const resolveImagePreviewUrl = useCallback(
    (attachmentPath: string) => {
      if (!rootPath || !previewServerInfo) return null
      const absolutePath = joinPath(rootPath, attachmentPath)
      return buildPreviewPageUrl(previewServerInfo.baseUrl, rootPath, absolutePath)
    },
    [previewServerInfo, rootPath]
  )

  const rollbackAttachments = async () => {
    if (!rootPath) return

    if (isNew) {
      for (const file of draft.attachments) {
        await removeRequirementAttachment(ipc, rootPath, file.path)
      }
      return
    }

    for (const file of sessionAddedRef.current) {
      await removeRequirementAttachment(ipc, rootPath, file.path)
    }
    sessionAddedRef.current = []
    pendingRemovedRef.current.clear()
  }

  const handleUploadFiles = async () => {
    if (!rootPath) return
    const result = await ipc.openAttachmentFiles()
    if (!result.success) {
      if (result.error && result.error !== 'Cancelled') showToast('上传失败', result.error)
      return
    }
    if (!result.data?.length) return

    const nextAttachments = [...draft.attachments]
    for (const sourcePath of result.data) {
      const attachment = await addRequirementAttachment(
        ipc,
        rootPath,
        draft.id,
        sourcePath,
        nextAttachments.map((a) => a.name)
      )
      if (!attachment) continue
      nextAttachments.push(attachment)
      if (!isNew) sessionAddedRef.current.push(attachment)
    }

    if (nextAttachments.length > draft.attachments.length) {
      onChange({ attachments: nextAttachments })
    }
  }

  const handleRemoveAttachment = async (attachmentId: string) => {
    if (!rootPath) return
    const target = draft.attachments.find((a) => a.id === attachmentId)
    if (!target) return

    const isBaseline = baselineAttachments.some((a) => a.id === attachmentId)

    if (isNew || !isBaseline) {
      await removeRequirementAttachment(ipc, rootPath, target.path)
      sessionAddedRef.current = sessionAddedRef.current.filter((a) => a.id !== attachmentId)
    } else {
      pendingRemovedRef.current.add(attachmentId)
    }

    onChange({ attachments: draft.attachments.filter((a) => a.id !== attachmentId) })
  }

  const handleUploadImage = useCallback(
    async (file: File): Promise<string | null> => {
      if (!rootPath) return null
      const attachment = await addRequirementAttachmentFromFile(
        ipc,
        rootPath,
        draft.id,
        file,
        draft.attachments.map((a) => a.name)
      )
      if (!attachment) {
        showToast('上传失败', '无法保存图片')
        return null
      }

      if (!isNew) sessionAddedRef.current.push(attachment)
      onChange({ attachments: [...draft.attachments, attachment] })
      return toRequirementImageMarkdownRef(attachment.path)
    },
    [draft.attachments, draft.id, ipc, isNew, onChange, rootPath, showToast]
  )

  const applyPolishedProse = useCallback(
    (value: string) => {
      const normalized = normalizeRequirementMarkdownImages(value)
      setProse(normalized)
      onChange({
        description: joinDescriptionWithTable(normalized, tableDataRef.current),
        descriptionFormat: 'markdown'
      })
    },
    [onChange]
  )

  const handlePolish = async () => {
    const snapshot: AiUndoSnapshot = {
      description: draft.description,
      descriptionFormat: draft.descriptionFormat
    }
    setAiLoading(true)
    aiLoadingRef.current = true
    setPolishOverlayPhase('active')
    setAiUndoSnapshot(null)
    try {
      const result = await runRequirementAiAction(
        'polish',
        draft.name,
        proseRef.current,
        (partial) => applyPolishedProse(partial)
      )
      applyPolishedProse(result)
      setAiUndoSnapshot(snapshot)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI 处理失败'
      showToast('AI 处理失败', message)
    } finally {
      setAiLoading(false)
      aiLoadingRef.current = false
      setPolishOverlayPhase('fading')
      window.setTimeout(() => setPolishOverlayPhase('hidden'), 520)
    }
  }

  const handleUndoAi = () => {
    if (!aiUndoSnapshot) return
    onChange({
      description: aiUndoSnapshot.description,
      descriptionFormat: aiUndoSnapshot.descriptionFormat
    })
    setAiUndoSnapshot(null)
  }

  const handleDescriptionChange = (value: string) => {
    if (aiLoadingRef.current) return
    setAiUndoSnapshot(null)
    const normalized = normalizeRequirementMarkdownImages(value)
    setProse(normalized)
    onChange({
      description: joinDescriptionWithTable(normalized, tableData),
      descriptionFormat: 'markdown'
    })
  }

  const handleTableChange = (nextTable: string[][] | null) => {
    setAiUndoSnapshot(null)
    setTableData(nextTable)
    onChange({
      description: joinDescriptionWithTable(prose, nextTable),
      descriptionFormat: 'markdown'
    })
  }

  const handleSave = async () => {
    if (!draft.name.trim()) {
      setSaveError('请填写需求名称')
      return
    }

    const scopeError = validateBeforeSave?.()
    if (scopeError) {
      setSaveError(scopeError)
      return
    }

    setSaveError(null)
    onChange(buildNormalizedDraft())
    await commitAttachmentChanges()
    onSave()
  }

  const handleCancel = async () => {
    await rollbackAttachments()
    setAiUndoSnapshot(null)
    onCancel()
  }

  const handleDelete = async () => {
    if (!rootPath) return
    const paths = new Set<string>()
    for (const file of draft.attachments) paths.add(file.path)
    for (const file of baselineAttachments) paths.add(file.path)
    for (const file of sessionAddedRef.current) paths.add(file.path)
    for (const filePath of paths) {
      await removeRequirementAttachment(ipc, rootPath, filePath)
    }
    removeItem(draft.id)
    sessionAddedRef.current = []
    pendingRemovedRef.current.clear()
    setAiUndoSnapshot(null)
    onCancel()
  }

  const aiDisabled = aiLoading
  const editorDisabled = aiDisabled

  const imageUrlResolver = useMemo(
    () => (relativePath: string) => resolveImagePreviewUrl(relativePath),
    [resolveImagePreviewUrl]
  )

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="panel-header gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleCancel()}
          className="text-[11px] text-foreground-muted hover:text-foreground transition-colors shrink-0"
        >
          取消
        </button>
        <span className="text-xs font-medium text-foreground truncate flex-1 min-w-0">
          {isNew ? `新建${scopeLabel}需求` : '编辑需求'}
        </span>
        <button
          type="button"
          onClick={() => void handleSave()}
          className="text-[11px] font-medium text-accent hover:text-accent/80 transition-colors shrink-0"
        >
          保存
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 min-h-0 space-y-3">
        <div>
          <label className="block text-[11px] text-foreground-muted mb-1">名称</label>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => onChange({ name: e.target.value })}
            disabled={editorDisabled}
            className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg
                       outline-none focus:border-accent text-foreground disabled:opacity-60"
            placeholder="需求名称"
          />
          {saveError ? (
            <p className="text-[10px] text-danger mt-1">{saveError}</p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1 gap-2">
            <label className="text-[11px] text-foreground-muted shrink-0">需求描述</label>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {aiUndoSnapshot ? (
                <button
                  type="button"
                  disabled={aiDisabled}
                  onClick={handleUndoAi}
                  className="text-[10px] px-2 py-0.5 rounded border border-amber-500/40
                             text-amber-600 dark:text-amber-400 hover:bg-amber-500/10
                             disabled:opacity-50 transition-colors"
                >
                  撤回润色
                </button>
              ) : null}
              <button
                type="button"
                disabled={aiDisabled}
                onClick={() => void handlePolish()}
                className="text-[10px] px-2 py-0.5 rounded border border-border-subtle
                           text-foreground-muted hover:text-foreground hover:border-border
                           disabled:opacity-50 transition-colors"
              >
                {aiLoading ? '润色中…' : '需求润色'}
              </button>
            </div>
          </div>
          <RequirementRichEditor
            value={prose}
            onChange={handleDescriptionChange}
            onUploadImage={rootPath ? handleUploadImage : undefined}
            resolveImageUrl={imageUrlResolver}
            disabled={editorDisabled}
            polishOverlayPhase={polishOverlayPhase}
          />
          <RequirementTableEditor
            table={tableData}
            onChange={handleTableChange}
            disabled={editorDisabled}
          />
        </div>

        <div>
          <label className="block text-[11px] text-foreground-muted mb-1.5">附件</label>
          <button
            type="button"
            onClick={() => void handleUploadFiles()}
            disabled={editorDisabled}
            className="w-full px-3 py-2 text-xs rounded-lg border border-dashed border-border
                       text-foreground-muted hover:text-foreground hover:border-accent
                       hover:bg-accent/5 transition-colors disabled:opacity-50"
          >
            上传文件（不限格式，单文件 ≤100MB）
          </button>

          {draft.attachments.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {draft.attachments.map((file) => (
                <li
                  key={file.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md
                             bg-surface-elevated border border-border-subtle"
                >
                  <span className="text-[11px] text-foreground truncate">{file.name}</span>
                  {canPreviewAttachment(file.path) ? (
                    <button
                      type="button"
                      onClick={() => handlePreviewAttachment(file.path)}
                      disabled={editorDisabled}
                      className="text-[10px] text-accent hover:text-accent/80 shrink-0 disabled:opacity-50"
                    >
                      预览
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleRemoveAttachment(file.id)}
                    disabled={editorDisabled}
                    className="text-[10px] text-foreground-subtle hover:text-danger shrink-0
                               disabled:opacity-50"
                  >
                    移除
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {!isNew ? (
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="w-full px-3 py-2 text-xs rounded-lg border border-danger/30 text-danger
                       hover:bg-danger/5 transition-colors"
          >
            删除需求
          </button>
        ) : null}
      </div>
    </div>
  )
}
