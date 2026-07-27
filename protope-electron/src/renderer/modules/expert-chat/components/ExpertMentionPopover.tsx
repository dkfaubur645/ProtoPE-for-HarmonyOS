import { useEffect, useRef } from 'react'
import type { ExpertProfile } from '@shared/types/expert'

interface ExpertMentionPopoverProps {
  open: boolean
  experts: ExpertProfile[]
  filter: string
  selectedIndex: number
  anchorRect: DOMRect | null
  onSelect: (expert: ExpertProfile) => void
  onOpenSettings: () => void
}

export function ExpertMentionPopover({
  open,
  experts,
  filter,
  selectedIndex,
  anchorRect,
  onSelect,
  onOpenSettings
}: ExpertMentionPopoverProps) {
  const listRef = useRef<HTMLDivElement>(null)

  const filtered = experts.filter((expert) =>
    expert.name.toLowerCase().includes(filter.toLowerCase())
  )

  useEffect(() => {
    if (!open || !listRef.current) return
    const selected = listRef.current.querySelector('[data-selected="true"]')
    selected?.scrollIntoView({ block: 'nearest' })
  }, [open, selectedIndex, filtered.length])

  if (!open || !anchorRect) return null

  return (
    <div
      className="absolute z-50 w-[240px] rounded-xl border border-border bg-surface-elevated shadow-panel overflow-hidden"
      style={{
        left: 0,
        bottom: '100%',
        marginBottom: 8
      }}
    >
      <div className="px-3 py-2 border-b border-border-subtle">
        <span className="text-[10px] font-semibold text-foreground-subtle uppercase tracking-wider">
          选择专家
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="px-3 py-3 text-xs text-foreground-muted">
          {experts.length === 0 ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-accent hover:underline"
            >
              请先在设置中添加专家
            </button>
          ) : (
            '没有匹配的专家'
          )}
        </div>
      ) : (
        <div ref={listRef} className="max-h-[200px] overflow-y-auto py-1">
          {filtered.map((expert, index) => (
            <button
              key={expert.id}
              type="button"
              data-selected={index === selectedIndex}
              onMouseDown={(e) => {
                e.preventDefault()
                onSelect(expert)
              }}
              className={`w-full px-3 py-2 text-left transition-colors ${
                index === selectedIndex
                  ? 'bg-accent/10 text-foreground'
                  : 'text-foreground-muted hover:bg-surface hover:text-foreground'
              }`}
            >
              <div className="text-[13px] font-medium">@{expert.name}</div>
              <div className="text-[11px] text-foreground-subtle line-clamp-1 mt-0.5">
                {expert.prompt}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
