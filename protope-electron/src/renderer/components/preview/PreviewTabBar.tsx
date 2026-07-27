import { usePreviewTabsStore, type PreviewTab } from '@renderer/stores/usePreviewTabsStore'
import { FileTypeIcon } from '@renderer/components/file-tree/FileTreeIcons'
import { getFileExtension } from '@shared/preview/previewFileKind'
import { SelectElementToggle } from './SelectElementToggle'
import { FloatingViewSwitcher } from './FloatingViewSwitcher'

function tabExtension(tab: PreviewTab): string | undefined {
  if (tab.kind === 'html') return '.html'
  const ext = getFileExtension(tab.path)
  return ext || undefined
}

interface PreviewTabBarProps {
  showSelectElement?: boolean
  selectElementActive?: boolean
  onToggleSelectElement?: () => void
  showViewSwitcher?: boolean
}

export function PreviewTabBar({
  showSelectElement = false,
  selectElementActive = false,
  onToggleSelectElement,
  showViewSwitcher = false
}: PreviewTabBarProps) {
  const tabs = usePreviewTabsStore((s) => s.tabs)
  const activeTabId = usePreviewTabsStore((s) => s.activeTabId)
  const setActiveTab = usePreviewTabsStore((s) => s.setActiveTab)
  const closeTab = usePreviewTabsStore((s) => s.closeTab)

  if (tabs.length === 0) return null

  return (
    <div className="flex items-center gap-0.5 px-2 py-1 border-b border-border-subtle shrink-0">
      <div className="flex items-center gap-0.5 flex-1 min-w-0 overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId
          return (
            <div
              key={tab.id}
              className={`
                group flex items-center gap-1.5 max-w-[180px] h-7 px-2 rounded-md shrink-0
                border transition-colors cursor-pointer
                ${active
                  ? 'bg-accent-muted border-accent/40 text-accent'
                  : 'border-transparent text-foreground-muted hover:bg-border-subtle hover:text-foreground'}
              `}
              onClick={() => setActiveTab(tab.id)}
            >
              <FileTypeIcon extension={tabExtension(tab)} type="file" />
              <span className="text-[11px] truncate">{tab.name}</span>
              <button
                type="button"
                aria-label={`关闭 ${tab.name}`}
                className={`
                  ml-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0
                  text-foreground-subtle hover:text-foreground hover:bg-border-subtle
                  opacity-0 group-hover:opacity-100 ${active ? 'opacity-100' : ''}
                `}
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(tab.id)
                }}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {showViewSwitcher ? <FloatingViewSwitcher compact /> : null}
        {showSelectElement && onToggleSelectElement ? (
          <SelectElementToggle
            active={selectElementActive}
            onClick={onToggleSelectElement}
            compact
          />
        ) : null}
      </div>
    </div>
  )
}
