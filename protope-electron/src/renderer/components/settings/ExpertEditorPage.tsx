import { useState } from 'react'
import { Button } from '@renderer/components/ui/Button'
import {
  settingsInputClass,
  settingsTextareaClass
} from './settingsFormStyles'

interface ExpertEditorPageProps {
  mode: 'create' | 'edit'
  initialName: string
  initialPrompt: string
  onBack: () => void
  onSave: (name: string, prompt: string) => { ok: boolean; error?: string }
}

export function ExpertEditorPage({
  mode,
  initialName,
  initialPrompt,
  onBack,
  onSave
}: ExpertEditorPageProps) {
  const [name, setName] = useState(initialName)
  const [prompt, setPrompt] = useState(initialPrompt)
  const [error, setError] = useState<string | null>(null)

  const handleSave = () => {
    const result = onSave(name, prompt)
    if (!result.ok) {
      setError(result.error ?? '保存失败，请检查输入')
      return
    }
    setError(null)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回专家列表"
          className="inline-flex items-center gap-1.5 px-2 py-1.5 -ml-2 rounded-lg text-sm text-foreground-muted
                     hover:text-foreground hover:bg-border-subtle transition-colors"
        >
          <span aria-hidden>←</span>
          返回
        </button>
      </div>

      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">
          {mode === 'create' ? '添加专家' : '编辑专家'}
        </h2>
        <p className="text-xs text-foreground-muted leading-relaxed">
          填写专家名称与能力提示词，保存后在专家沟通中可通过 @ 选择使用。
        </p>
      </div>

      <section className="space-y-4 p-4 rounded-xl border border-border-subtle bg-surface-elevated/40">
        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">专家名称</label>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder="例如：产品顾问"
            className={settingsInputClass}
          />
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">专家能力（提示词）</label>
          <textarea
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value)
              setError(null)
            }}
            placeholder="描述该专家的专长与回答风格…"
            className={settingsTextareaClass}
          />
        </div>

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <Button variant="primary" size="md" onClick={handleSave} className="rounded-xl">
          保存
        </Button>
      </section>
    </div>
  )
}
