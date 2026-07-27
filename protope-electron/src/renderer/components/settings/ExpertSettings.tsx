import { useEffect, useMemo, useState } from 'react'
import { useExpertConfigStore } from '@renderer/stores/useExpertConfigStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { exportExpertPrompts } from '@renderer/services/expert/expertPromptExport'
import { Button } from '@renderer/components/ui/Button'
import { ExportIcon } from '@renderer/components/titlebar/TitleBarIcons'
import { randomUUID } from '@renderer/utils/id'
import { ExpertEditorPage } from './ExpertEditorPage'
import { settingsGhostButtonClass, settingsHeaderIconButtonClass } from './settingsFormStyles'

type ExpertEditorState = { mode: 'create' } | { mode: 'edit'; id: string }

export function ExpertSettings() {
  const ipc = useIPC()
  const setDemoToast = useAppStore((s) => s.setDemoToast)
  const experts = useExpertConfigStore((s) => s.experts)
  const addExpert = useExpertConfigStore((s) => s.addExpert)
  const updateExpert = useExpertConfigStore((s) => s.updateExpert)
  const removeExpert = useExpertConfigStore((s) => s.removeExpert)
  const isNameTaken = useExpertConfigStore((s) => s.isNameTaken)
  const getExpertById = useExpertConfigStore((s) => s.getExpertById)

  const [editor, setEditor] = useState<ExpertEditorState | null>(null)
  const [exporting, setExporting] = useState(false)

  const editingExpert = useMemo(() => {
    if (!editor || editor.mode !== 'edit') return undefined
    return getExpertById(editor.id)
  }, [editor, getExpertById, experts])

  useEffect(() => {
    if (editor?.mode === 'edit' && !editingExpert) {
      setEditor(null)
    }
  }, [editor, editingExpert])

  const handleSave = (name: string, prompt: string): { ok: boolean; error?: string } => {
    const trimmedName = name.trim()
    const trimmedPrompt = prompt.trim()

    if (!trimmedName) {
      return { ok: false, error: '请填写专家名称' }
    }
    if (!trimmedPrompt) {
      return { ok: false, error: '请填写专家能力描述' }
    }

    if (editor?.mode === 'create') {
      if (isNameTaken(trimmedName)) {
        return { ok: false, error: '专家名称已存在' }
      }
      const created = addExpert(trimmedName, trimmedPrompt)
      if (!created) {
        return { ok: false, error: '添加失败，请检查输入' }
      }
      setEditor(null)
      return { ok: true }
    }

    if (editor?.mode === 'edit') {
      if (isNameTaken(trimmedName, editor.id)) {
        return { ok: false, error: '专家名称已存在' }
      }
      const ok = updateExpert(editor.id, { name: trimmedName, prompt: trimmedPrompt })
      if (!ok) {
        return { ok: false, error: '保存失败，请检查输入' }
      }
      setEditor(null)
      return { ok: true }
    }

    return { ok: false, error: '保存失败，请检查输入' }
  }

  const handleExportAll = async () => {
    setExporting(true)
    try {
      const result = await exportExpertPrompts(ipc, experts)
      if (result.cancelled) return
      if (!result.success) {
        setDemoToast({
          id: randomUUID(),
          title: '导出失败',
          message: result.error ?? '无法导出专家提示词'
        })
        window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
        return
      }
      setDemoToast({
        id: randomUUID(),
        title: '导出成功',
        message: experts.length === 1 ? '专家提示词已保存' : '专家提示词已打包为 ZIP'
      })
      window.setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
    } finally {
      setExporting(false)
    }
  }

  if (editor?.mode === 'create') {
    return (
      <ExpertEditorPage
        mode="create"
        initialName=""
        initialPrompt=""
        onBack={() => setEditor(null)}
        onSave={handleSave}
      />
    )
  }

  if (editor?.mode === 'edit' && editingExpert) {
    return (
      <ExpertEditorPage
        mode="edit"
        initialName={editingExpert.name}
        initialPrompt={editingExpert.prompt}
        onBack={() => setEditor(null)}
        onSave={handleSave}
      />
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground mb-1">专家配置</h2>
          <p className="text-xs text-foreground-muted leading-relaxed">
            维护专家名称与能力提示词。在专家沟通中输入 @ 即可选择专家，提示词将作用于当前会话。
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {experts.length > 0 ? (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportAll()}
              className={settingsHeaderIconButtonClass}
              title="导出全部提示词"
              aria-label="导出全部提示词"
            >
              {exporting ? (
                <span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <ExportIcon />
              )}
            </button>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setEditor({ mode: 'create' })}
            className="h-8 min-w-8 rounded-xl px-3"
          >
            添加专家
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {experts.length === 0 ? (
          <p className="text-xs text-foreground-subtle py-2">暂无专家，请添加。</p>
        ) : (
          experts.map((expert) => (
            <div
              key={expert.id}
              className="flex items-start gap-3 p-3 rounded-xl border border-border-subtle bg-surface-elevated/60"
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground">{expert.name}</div>
                <div className="text-xs text-foreground-muted mt-1 line-clamp-2">{expert.prompt}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditor({ mode: 'edit', id: expert.id })}
                  className={settingsGhostButtonClass}
                >
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => removeExpert(expert.id)}
                  className={`${settingsGhostButtonClass} text-danger hover:text-danger`}
                >
                  删除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
