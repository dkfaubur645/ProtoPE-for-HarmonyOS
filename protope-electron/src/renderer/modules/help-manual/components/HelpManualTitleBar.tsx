import { usePlatform } from '@renderer/hooks/usePlatform'

interface HelpManualTitleBarProps {
  query: string
  onQueryChange: (value: string) => void
}

export function HelpManualTitleBar({ query, onQueryChange }: HelpManualTitleBarProps) {
  const { isWindows } = usePlatform()
  const searchContainerClass = isWindows ? 'pr-[138px]' : 'pr-2'

  return (
    <header
      className="drag-region flex items-center h-[var(--titlebar-height)] shrink-0
                 bg-surface/75 glass border-b border-border-subtle select-none gap-2"
    >
      <div className="flex-1 min-w-0" aria-hidden="true" />

      <div className={`no-drag flex items-center shrink-0 ${searchContainerClass}`}>
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="搜索帮助内容…"
          aria-label="搜索帮助内容"
          className="w-[240px] h-7 px-3 rounded-md border border-border-subtle
                     bg-surface-elevated text-[12px] text-foreground placeholder:text-foreground-muted
                     focus:outline-none focus:ring-1 focus:ring-accent/40"
        />
      </div>
    </header>
  )
}
