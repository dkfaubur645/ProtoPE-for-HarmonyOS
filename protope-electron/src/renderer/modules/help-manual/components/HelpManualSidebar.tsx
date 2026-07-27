import { HELP_MANUAL_LAYOUT } from '@shared/constants'
import type { HelpManualSection } from '../helpManualData'

interface HelpManualSidebarProps {
  sections: HelpManualSection[]
  activeSectionId: string
  searchQuery: string
  searchResults: Array<{ section: HelpManualSection; path: string[] }>
  onSelect: (id: string) => void
}

function SidebarItem({
  section,
  depth,
  activeSectionId,
  onSelect
}: {
  section: HelpManualSection
  depth: number
  activeSectionId: string
  onSelect: (id: string) => void
}) {
  const active = section.id === activeSectionId

  return (
    <>
      <button
        type="button"
        onClick={() => onSelect(section.id)}
        className={`w-full text-left px-3 py-1.5 text-[12px] truncate transition-colors
          ${active ? 'bg-accent/10 text-accent font-medium' : 'text-foreground-muted hover:bg-surface-elevated hover:text-foreground'}`}
        style={{ paddingLeft: `${12 + depth * 12}px` }}
      >
        {section.title}
      </button>
      {section.children?.map((child) => (
        <SidebarItem
          key={child.id}
          section={child}
          depth={depth + 1}
          activeSectionId={activeSectionId}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}

export function HelpManualSidebar({
  sections,
  activeSectionId,
  searchQuery,
  searchResults,
  onSelect
}: HelpManualSidebarProps) {
  const showingSearch = Boolean(searchQuery.trim())

  return (
    <aside
      className="shrink-0 border-r border-border-subtle bg-surface-elevated/40 overflow-y-auto"
      style={{ width: HELP_MANUAL_LAYOUT.sidebarWidth }}
    >
      <div className="px-3 py-2 text-[11px] font-medium text-foreground-muted uppercase tracking-wide">
        {showingSearch ? '搜索结果' : '目录'}
      </div>
      <nav className="pb-3">
        {showingSearch ? (
          searchResults.length === 0 ? (
            <p className="px-3 py-2 text-[12px] text-foreground-muted">无匹配内容</p>
          ) : (
            searchResults.map(({ section }) => (
              <button
                key={section.id}
                type="button"
                onClick={() => onSelect(section.id)}
                className={`w-full text-left px-3 py-1.5 text-[12px] truncate transition-colors
                  ${section.id === activeSectionId ? 'bg-accent/10 text-accent font-medium' : 'text-foreground-muted hover:bg-surface-elevated hover:text-foreground'}`}
              >
                {section.title}
              </button>
            ))
          )
        ) : (
          sections.map((section) => (
            <SidebarItem
              key={section.id}
              section={section}
              depth={0}
              activeSectionId={activeSectionId}
              onSelect={onSelect}
            />
          ))
        )}
      </nav>
    </aside>
  )
}
