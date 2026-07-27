import { useCallback, useEffect, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import type { TemplateLibraryItem } from '@shared/types/template'

export function TemplateSettings() {
  const ipc = useIPC()
  const [templates, setTemplates] = useState<TemplateLibraryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadTemplates = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await ipc.listTemplates()
      if (result.success && result.data) {
        setTemplates(result.data)
      } else {
        setError(result.error || '读取模板列表失败')
      }
    } finally {
      setLoading(false)
    }
  }, [ipc])

  useEffect(() => {
    void loadTemplates()
  }, [loadTemplates])

  const handleAdd = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await ipc.addTemplate()
      if (result.success && result.data) {
        setTemplates((items) => [result.data as TemplateLibraryItem, ...items])
      } else if (result.error && result.error !== '已取消') {
        setError(result.error)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleRemove = async (id: string) => {
    setLoading(true)
    setError(null)
    try {
      const result = await ipc.removeTemplate(id)
      if (result.success) {
        setTemplates((items) => items.filter((item) => item.id !== id))
      } else {
        setError(result.error || '删除模板失败')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">模板管理</h2>
          <p className="mt-1 text-sm text-foreground-muted">
            添加 `.protopet` 模板文件后会复制到本机模板库，重启应用后仍会保留。
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={loading}
          className="shrink-0 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground shadow-soft transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          添加模板
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      ) : null}

      {templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center">
          <div className="text-sm font-medium text-foreground">暂无模板</div>
          <p className="mt-1 text-xs text-foreground-muted">
            点击“添加模板”选择 `.protope` 文件，模板信息会持久化保存到本机。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((template) => (
            <article
              key={template.id}
              className="rounded-xl border border-border bg-surface p-4 shadow-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">{template.name}</h3>
                  {template.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                      {template.description}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemove(template.id)}
                  disabled={loading}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-foreground-muted transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger disabled:opacity-60"
                >
                  删除
                </button>
              </div>

            </article>
          ))}
        </div>
      )}
    </section>
  )
}
