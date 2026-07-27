interface SelectElementToggleProps {
  active: boolean
  onClick: () => void
  /** Compact size for use in tab bar. */
  compact?: boolean
}

/**
 * Cursor-style "Select element" toggle.
 * Off (default): outline pointer icon, muted color.
 * On: filled-style, accent color, with subtle background.
 */
export function SelectElementToggle({ active, onClick, compact = false }: SelectElementToggleProps) {
  const label = active ? '关闭选择元素' : '选择元素加入对话'
  const size = compact ? 14 : 15

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`
        flex items-center justify-center shrink-0 rounded-md transition-colors
        ${compact ? 'w-6 h-6' : 'w-7 h-7'}
        ${active
          ? 'bg-accent-muted text-accent border border-accent/40'
          : 'text-foreground-subtle hover:text-foreground hover:bg-border-subtle border border-transparent'}
      `}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {/* arrow / cursor */}
        <path d="M4 4l6.5 16 2.4-6.5L19.5 11 4 4z" />
        {/* select corner brackets */}
        <path d="M14 14l4 4" />
        <path d="M16 18h2v-2" opacity={active ? 1 : 0.6} />
      </svg>
    </button>
  )
}
