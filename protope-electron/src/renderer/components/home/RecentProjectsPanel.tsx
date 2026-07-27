import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useIPC } from '@renderer/hooks/useIPC'
import type { ProjectMeta } from '@shared/types/project'

type RecentViewMode = 'card' | 'list'

interface RecentProjectsPanelProps {
  onOpenRecentProject: (project: ProjectMeta) => void
}

function formatUpdatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function getProjectLocation(project: ProjectMeta): string {
  return project.documentPath ?? project.path
}

function ProjectModeBadge({ mode }: { mode: ProjectMeta['exportMode'] }) {
  return (
    <span className="shrink-0 rounded-full bg-accent-muted px-2.5 py-1 text-xs text-foreground-muted">
      {mode === 'preview' ? '预览' : '编辑'}
    </span>
  )
}

function RecentViewToggle({ value, onChange }: { value: RecentViewMode; onChange: (mode: RecentViewMode) => void }) {
  const items: Array<{ id: RecentViewMode; label: string }> = [
    { id: 'card', label: '卡片' },
    { id: 'list', label: '列表' }
  ]

  return (
    <div className="flex rounded-full border border-border bg-surface p-1 shadow-soft" role="group" aria-label="最近文件视图">
      {items.map((item) => {
        const active = value === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`rounded-full px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${active
              ? 'bg-accent text-accent-foreground shadow-soft'
              : 'text-foreground-muted hover:bg-accent-muted hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

export function RecentProjectsPanel({ onOpenRecentProject }: RecentProjectsPanelProps) {
  const ipc = useIPC()
  const [projects, setProjects] = useState<ProjectMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<RecentViewMode>('card')

  useEffect(() => {
    let cancelled = false

    async function loadRecentProjects() {
      setLoading(true)
      setError(null)
      const result = await ipc.getRecentProjects()
      if (cancelled) return

      if (result.success && result.data) {
        setProjects(result.data)
      } else {
        setError(result.error ?? '最近项目读取失败')
      }
      setLoading(false)
    }

    void loadRecentProjects()

    return () => {
      cancelled = true
    }
  }, [ipc])

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-10 py-9">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">最近的文件</h1>
          <p className="mt-1 text-sm text-foreground-muted">快速回到最近打开或编辑过的原型项目。</p>
        </div>
        <RecentViewToggle value={viewMode} onChange={setViewMode} />
      </div>

      {loading ? (
        <div className={viewMode === 'card' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'flex flex-col gap-3'}>
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-danger shadow-soft">
          {error}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface p-10 text-center shadow-soft">
          <p className="text-base font-medium text-foreground">暂无最近项目</p>
          <p className="mt-2 max-w-sm text-sm text-foreground-muted">通过左侧“打开原型”打开已有 .protope 项目后，它会出现在这里。</p>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project, index) => (
            <motion.button
              key={project.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              onClick={() => onOpenRecentProject(project)}
              className="group rounded-2xl border border-border bg-surface p-5 text-left shadow-soft transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-foreground group-hover:text-accent">
                    {project.name}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-foreground-muted">
                    {getProjectLocation(project)}
                  </p>
                </div>
                <ProjectModeBadge mode={project.exportMode} />
              </div>
              <p className="mt-4 text-xs text-foreground-subtle">最近更新 {formatUpdatedAt(project.updatedAt)}</p>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          {projects.map((project, index) => (
            <motion.button
              key={project.id}
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.02 }}
              onClick={() => onOpenRecentProject(project)}
              className={`group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/40 ${index === 0 ? '' : 'border-t border-border-subtle'}`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-muted text-sm font-semibold text-foreground">
                {project.name.trim().slice(0, 1) || 'P'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <p className="truncate text-sm font-medium text-foreground group-hover:text-accent">
                    {project.name}
                  </p>
                  <ProjectModeBadge mode={project.exportMode} />
                </div>
                <p className="mt-1 truncate text-xs text-foreground-muted">{getProjectLocation(project)}</p>
              </div>
              <span className="shrink-0 text-xs text-foreground-subtle">
                {formatUpdatedAt(project.updatedAt)}
              </span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
