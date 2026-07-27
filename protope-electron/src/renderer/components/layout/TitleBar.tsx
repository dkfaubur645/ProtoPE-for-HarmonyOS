import { useAppStore } from '@renderer/stores/useAppStore'
import { IconButton } from '@renderer/components/ui/IconButton'
import { ThemeToggle } from '@renderer/components/ui/ThemeToggle'

export function TitleBar() {
  const { toggleSidebar, toggleRightPanel, sidebarVisible, rightPanelVisible } = useAppStore()

  return (
    <div className="drag-region flex items-center h-[var(--titlebar-height)] bg-surface border-b border-border-subtle shrink-0">
      <div className="flex-1 flex items-center justify-center">
        <span className="text-xs text-foreground-muted font-medium tracking-wide">
          ProtoPE
        </span>
      </div>

      <div className="flex items-center gap-0.5 px-3 no-drag">
        <IconButton
          label="Toggle sidebar"
          active={sidebarVisible}
          onClick={toggleSidebar}
          icon={<SidebarIcon />}
        />
        <IconButton
          label="Toggle AI panel"
          active={rightPanelVisible}
          onClick={toggleRightPanel}
          icon={<ChatIcon />}
        />
        <ThemeToggle />
      </div>
    </div>
  )
}

function SidebarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}
