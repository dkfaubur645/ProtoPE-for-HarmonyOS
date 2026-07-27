import { useEffect, useMemo, useState } from 'react'
import { useAIConfigStore, createDefaultEntry } from '@renderer/stores/useAIConfigStore'
import {
  getTemplateLabel,
  isEntryConfigured
} from '@shared/ai/configuredModels'
import type { ModelConfigEntry } from '@shared/types/ai'
import { Button } from '@renderer/components/ui/Button'
import { randomUUID } from '@renderer/utils/id'
import { ModelEditorPage, type ModelEditorDraft } from './ModelEditorPage'
import { settingsGhostButtonClass } from './settingsFormStyles'

type ModelEditorState = { mode: 'create' } | { mode: 'edit'; id: string }

export function ModelSettings() {
  const modelEntries = useAIConfigStore((s) => s.modelEntries)
  const addModelEntry = useAIConfigStore((s) => s.addModelEntry)
  const updateModelEntry = useAIConfigStore((s) => s.updateModelEntry)
  const removeModelEntry = useAIConfigStore((s) => s.removeModelEntry)
  const getEntryById = useAIConfigStore((s) => s.getEntryById)
  const persistNow = useAIConfigStore((s) => s.persistNow)

  const [editor, setEditor] = useState<ModelEditorState | null>(null)

  const editingEntry = useMemo(() => {
    if (!editor || editor.mode !== 'edit') return undefined
    return getEntryById(editor.id)
  }, [editor, getEntryById, modelEntries])

  useEffect(() => {
    if (editor?.mode === 'edit' && !editingEntry) {
      setEditor(null)
    }
  }, [editor, editingEntry])

  const validateDraft = (draft: ModelEditorDraft): { ok: boolean; error?: string } => {
    if (!draft.name.trim()) {
      return { ok: false, error: '请填写显示名称' }
    }
    if (!draft.modelId.trim()) {
      return { ok: false, error: '请填写模型 ID' }
    }
    if (draft.template === 'custom' && !draft.baseURL.trim()) {
      return { ok: false, error: '请填写 API 地址' }
    }
    if (draft.template !== 'ollama' && draft.template !== 'custom' && !draft.apiKey.trim()) {
      return { ok: false, error: '请填写 API Key' }
    }
    return { ok: true }
  }

  const handleSave = async (draft: ModelEditorDraft): Promise<{ ok: boolean; error?: string }> => {
    const validation = validateDraft(draft)
    if (!validation.ok) return validation

    if (editor?.mode === 'create') {
      addModelEntry({
        ...draft,
        id: draft.id || randomUUID()
      })
      const persisted = await persistNow()
      if (!persisted) return { ok: false, error: '保存失败，请重试' }
      setEditor(null)
      return { ok: true }
    }

    if (editor?.mode === 'edit') {
      const ok = updateModelEntry(editor.id, {
        name: draft.name,
        template: draft.template,
        modelId: draft.modelId,
        baseURL: draft.baseURL,
        apiKey: draft.apiKey,
        enabled: draft.enabled
      })
      if (!ok) {
        return { ok: false, error: '保存失败，请检查输入' }
      }
      const persisted = await persistNow()
      if (!persisted) return { ok: false, error: '保存失败，请重试' }
      setEditor(null)
      return { ok: true }
    }

    return { ok: false, error: '保存失败，请检查输入' }
  }

  if (editor?.mode === 'create') {
    const draft = createDefaultEntry()
    return (
      <ModelEditorPage
        mode="create"
        initialEntry={{
          id: draft.id,
          name: draft.name,
          template: draft.template,
          modelId: draft.modelId,
          baseURL: draft.baseURL,
          apiKey: draft.apiKey,
          enabled: draft.enabled
        }}
        onBack={() => setEditor(null)}
        onSave={handleSave}
      />
    )
  }

  if (editor?.mode === 'edit' && editingEntry) {
    return (
      <ModelEditorPage
        mode="edit"
        initialEntry={{
          id: editingEntry.id,
          name: editingEntry.name,
          template: editingEntry.template,
          modelId: editingEntry.modelId,
          baseURL: editingEntry.baseURL,
          apiKey: editingEntry.apiKey,
          enabled: editingEntry.enabled
        }}
        onBack={() => setEditor(null)}
        onSave={handleSave}
      />
    )
  }

  const sortedEntries = [...modelEntries].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground mb-1">模型配置</h2>
          <p className="text-xs text-foreground-muted leading-relaxed">
            添加并管理多个 AI 模型。启用的模型可在聊天与专家沟通中选择；禁用的模型将保留配置但不显示。
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setEditor({ mode: 'create' })}
          className="h-8 min-w-8 rounded-xl px-3 shrink-0"
        >
          添加模型
        </Button>
      </div>

      <div className="space-y-2">
        {sortedEntries.length === 0 ? (
          <p className="text-xs text-foreground-subtle py-2">暂无模型，请添加。</p>
        ) : (
          sortedEntries.map((entry) => (
            <ModelEntryCard
              key={entry.id}
              entry={entry}
              onEdit={() => setEditor({ mode: 'edit', id: entry.id })}
              onRemove={() => removeModelEntry(entry.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}

function ModelEntryCard({
  entry,
  onEdit,
  onRemove
}: {
  entry: ModelConfigEntry
  onEdit: () => void
  onRemove: () => void
}) {
  const configured = isEntryConfigured(entry)

  return (
    <div
      className={`flex items-start gap-3 p-3 rounded-xl border bg-surface-elevated/60 ${
        entry.enabled ? 'border-border-subtle' : 'border-border-subtle/60 opacity-80'
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-foreground">
            {entry.name.trim() || getTemplateLabel(entry.template)}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-md border border-border-subtle text-foreground-muted">
            {getTemplateLabel(entry.template)}
          </span>
          {!entry.enabled ? (
            <span className="text-[10px] text-foreground-subtle">已禁用</span>
          ) : configured ? (
            <span className="text-[10px] text-green-600 dark:text-green-400">已配置</span>
          ) : (
            <span className="text-[10px] text-foreground-subtle">未完成配置</span>
          )}
        </div>
        <div className="text-xs text-foreground-muted mt-1 font-mono truncate">{entry.modelId || '—'}</div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button type="button" onClick={onEdit} className={settingsGhostButtonClass}>
          编辑
        </button>
        <button
          type="button"
          onClick={onRemove}
          className={`${settingsGhostButtonClass} text-danger hover:text-danger`}
        >
          删除
        </button>
      </div>
    </div>
  )
}
