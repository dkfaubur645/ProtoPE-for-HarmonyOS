import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import type { TemplateLibraryItem } from '@shared/types/template'

type TemplateAction = 'open' | 'delete'

const TEMPLATE_CARD_TONES = [
  'from-accent-muted to-border-subtle',
  'from-border-subtle to-accent-muted',
  'from-surface to-accent-muted',
  'from-accent-muted to-surface',
  'from-border-subtle to-surface'
] as const

interface CreatePrototypePanelProps {
  onCreateBlank: () => void
  onTemplateAction: (action: TemplateAction, template: TemplateLibraryItem) => void | Promise<void>
  onAddTemplate: () => void
}

interface TemplateContextMenuState {
  x: number
  y: number
  template: TemplateLibraryItem
}

function AddIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-foreground">
      <path d="M14 6v16M6 14h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function TemplateContextMenu({
  state,
  onClose,
  onAction
}: {
  state: TemplateContextMenuState | null
  onClose: () => void
  onAction: (action: TemplateAction, template: TemplateLibraryItem) => void
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  useDismissOnOutsideInteract(ref, onClose, { enabled: Boolean(state) })

  if (!state) return null

  return (
    <AnimatePresence>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4 }}
        transition={{ duration: 0.12 }}
        className="fixed z-[220] w-36 overflow-hidden rounded-xl border border-border bg-surface-elevated p-1 shadow-panel"
        style={{ left: state.x, top: state.y }}
        onMouseDown={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onAction('open', state.template)}
          className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-foreground-muted transition-colors hover:bg-accent-muted hover:text-foreground"
        >
          打开
        </button>
        <button
          type="button"
          onClick={() => onAction('delete', state.template)}
          className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger/10"
        >
          删除
        </button>
      </motion.div>
    </AnimatePresence>
  )
}

function TemplateCard({
  template,
  tone,
  onOpen,
  onContextMenu
}: {
  template: TemplateLibraryItem
  tone: string
  onOpen: () => void
  onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      onContextMenu={onContextMenu}
      className="group overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-soft transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      <div className={`h-32 overflow-hidden bg-gradient-to-br ${tone} p-3`}>
        <div className="min-h-[184px] rounded-xl border border-border-subtle bg-surface-elevated/75 p-3 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="h-3 w-20 rounded-full bg-accent-muted" />
            <div className="flex gap-1.5">
              <div className="h-2.5 w-8 rounded-full bg-border-subtle" />
              <div className="h-2.5 w-8 rounded-full bg-border-subtle" />
            </div>
          </div>
          <div className="mt-4 h-9 w-3/4 rounded-lg bg-foreground/10" />
          <div className="mt-2 h-2.5 w-2/3 rounded-full bg-border-subtle" />
          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="col-span-2 h-16 rounded-lg bg-border-subtle" />
            <div className="h-16 rounded-lg bg-accent-muted" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="h-10 rounded-lg bg-surface" />
            <div className="h-10 rounded-lg bg-surface" />
            <div className="h-10 rounded-lg bg-surface" />
          </div>
        </div>
      </div>
      <div className="p-4">
        <p className="truncate text-sm font-medium text-foreground group-hover:text-accent">
          {template.name}
        </p>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-foreground-muted">
          {template.description || template.styleSummary}
        </p>
      </div>
    </button>
  )
}

export function CreatePrototypePanel({
  onCreateBlank,
  onTemplateAction,
  onAddTemplate
}: CreatePrototypePanelProps) {
  const ipc = useIPC()
  const [templates, setTemplates] = useState<TemplateLibraryItem[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<TemplateContextMenuState | null>(null)

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true)
    setTemplateError(null)
    try {
      const result = await ipc.listTemplates()
      if (result.success && result.data) {
        setTemplates(result.data)
      } else {
        setTemplateError(result.error || '模板列表加载失败')
      }
    } finally {
      setLoadingTemplates(false)
    }
  }, [ipc])

  useEffect(() => {
    const handleFocus = () => void loadTemplates()
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void loadTemplates()
      }
    }

    void loadTemplates()
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [loadTemplates])

  const handleTemplateAction = useCallback(
    (action: TemplateAction, template: TemplateLibraryItem) => {
      setContextMenu(null)
      void onTemplateAction(action, template)
      if (action === 'delete') {
        setTemplates((items) => items.filter((item) => item.id !== template.id))
      }
    },
    [onTemplateAction]
  )

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-10 py-9">
      <section>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">创建空白原型</h1>
        <button
          type="button"
          onClick={onCreateBlank}
          className="mt-4 flex h-36 w-56 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface shadow-soft transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated shadow-soft">
            <AddIcon />
          </span>
          <span className="text-sm font-medium text-foreground">新建空白项目</span>
        </button>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">基于模板创建</h2>
            <p className="mt-1 text-sm text-foreground-muted">
              从模板库选择 `.protopet` 模板，打开后可继续生成同风格原型。
            </p>
          </div>
        </div>

        {loadingTemplates ? (
          <div className="mt-4 rounded-2xl border border-border bg-surface px-5 py-8 text-sm text-foreground-muted shadow-soft">
            正在加载模板…
          </div>
        ) : templateError ? (
          <div className="mt-4 rounded-2xl border border-danger/30 bg-danger/10 px-5 py-4 text-sm text-danger">
            {templateError}
          </div>
        ) : templates.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center shadow-soft">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-elevated shadow-soft">
              <AddIcon />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">暂无可用模板</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-foreground-muted">
              你还没有在“设置 - 模板管理”中添加模板。添加 `.protopet` 模板后，这里会展示可用于创建原型的模板卡片。
            </p>
            <button
              type="button"
              onClick={onAddTemplate}
              className="mt-5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-foreground shadow-soft transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              添加模板
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template, index) => (
              <TemplateCard
                key={template.id}
                template={template}
                tone={TEMPLATE_CARD_TONES[index % TEMPLATE_CARD_TONES.length]}
                onOpen={() => void onTemplateAction('open', template)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  setContextMenu({ x: event.clientX, y: event.clientY, template })
                }}
              />
            ))}
          </div>
        )}
      </section>

      <TemplateContextMenu
        state={contextMenu}
        onClose={() => setContextMenu(null)}
        onAction={handleTemplateAction}
      />
    </div>
  )
}
