import { memo, useEffect, useRef, useState } from 'react'
import type { ConfiguredModel } from '@shared/ai/configuredModels'

interface ConfiguredModelSelectorProps {
  configuredModels: ConfiguredModel[]
  activeModel: ConfiguredModel | null
  disabled?: boolean
  onSelect: (entryId: string) => void
  onAddModel?: () => void
  className?: string
  menuAlign?: 'left' | 'right'
}

export const ConfiguredModelSelector = memo(function ConfiguredModelSelector({
  configuredModels,
  activeModel,
  disabled = false,
  onSelect,
  onAddModel,
  className = '',
  menuAlign = 'right'
}: ConfiguredModelSelectorProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [open])

  if (configuredModels.length === 0 || !activeModel) return null

  const handleSelect = (entryId: string) => {
    onSelect(entryId)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`relative ${className}`.trim()}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 max-w-[220px] rounded-full border border-border-subtle
                   px-2.5 py-1 text-[10px] text-foreground-muted hover:text-foreground hover:bg-surface
                   disabled:opacity-50 transition-colors"
        title={activeModel.label}
        aria-expanded={open}
      >
        <span className="truncate">{activeModel.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden
          className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path
            d="M6 9l6 6 6-6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <div
          className={`absolute bottom-full mb-1 z-20 min-w-[220px] max-w-[280px] rounded-2xl border border-border-subtle bg-surface-elevated shadow-panel py-1 overflow-hidden ${
            menuAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {configuredModels.map((item) => {
            const selected = item.id === activeModel.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full px-3 py-2 text-left text-[11px] transition-colors ${
                  selected
                    ? 'bg-accent/10 text-accent'
                    : 'text-foreground hover:bg-surface'
                }`}
              >
                <span className="font-medium">{item.name}</span>
                <span className="ml-1 text-foreground-muted">· {item.model}</span>
              </button>
            )
          })}
          {onAddModel ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onAddModel()
              }}
              className="w-full px-3 py-2 text-left text-[11px] text-foreground-muted hover:text-foreground hover:bg-surface border-t border-border-subtle transition-colors"
            >
              添加新模型
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
})
