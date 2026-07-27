import { useAppStore, type PreviewViewMode } from '@renderer/stores/useAppStore'

interface FloatingViewSwitcherProps {
  disabled?: boolean
  compact?: boolean
}

const OPTIONS: { id: PreviewViewMode; label: string; icon: 'page' | 'canvas' }[] = [
  { id: 'page', label: '页面视图', icon: 'page' },
  { id: 'canvas', label: '画布视图', icon: 'canvas' }
]

function PreviewModeIcon({ icon, active, size }: { icon: 'page' | 'canvas'; active: boolean; size: number }) {
  const strokeWidth = active ? 2 : 1.7

  if (icon === 'canvas') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M5 5h14v14H5z" />
        <path d="M9 9h2.8v2.8H9z" opacity={active ? 1 : 0.7} />
        <path d="M14 9h2v2" opacity={active ? 1 : 0.7} />
        <path d="M9 15h2v2" opacity={active ? 1 : 0.7} />
        <path d="M14 15h3v2h-3z" opacity={active ? 1 : 0.7} />
      </svg>
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <path d="M8.5 8h7" opacity={active ? 1 : 0.7} />
      <path d="M8.5 12h7" opacity={active ? 1 : 0.7} />
      <path d="M8.5 16h4" opacity={active ? 1 : 0.7} />
    </svg>
  )
}

export function FloatingViewSwitcher({ disabled = false, compact = false }: FloatingViewSwitcherProps) {
  const previewViewMode = useAppStore((s) => s.previewViewMode)
  const setPreviewViewMode = useAppStore((s) => s.setPreviewViewMode)
  const size = compact ? 14 : 15

  if (disabled) return null

  return (
    <div className="flex items-center gap-1 shrink-0" role="group" aria-label="预览视图切换">
      {OPTIONS.map((opt) => {
        const active = previewViewMode === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setPreviewViewMode(opt.id)}
            aria-label={opt.label}
            aria-pressed={active}
            title={opt.label}
            className={`
              flex items-center justify-center shrink-0 rounded-md transition-colors
              ${compact ? 'w-6 h-6' : 'w-7 h-7'}
              ${active
                ? 'bg-accent-muted text-accent border border-accent/40'
                : 'text-foreground-subtle hover:text-foreground hover:bg-border-subtle border border-transparent'}
            `}
          >
            <PreviewModeIcon icon={opt.icon} active={active} size={size} />
          </button>
        )
      })}
    </div>
  )
}
