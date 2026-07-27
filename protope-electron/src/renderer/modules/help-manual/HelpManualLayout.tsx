import { useMemo, useState } from 'react'
import {
  HELP_MANUAL_SECTIONS,
  findHelpManualSectionById,
  searchHelpManualSections,
  type HelpManualSection
} from './helpManualData'
import { HelpManualTitleBar } from './components/HelpManualTitleBar'
import { HelpManualSidebar } from './components/HelpManualSidebar'
import { HelpManualContent } from './components/HelpManualContent'

export function HelpManualLayout() {
  const [activeSectionId, setActiveSectionId] = useState<string>(
    HELP_MANUAL_SECTIONS[0]?.id ?? 'welcome'
  )
  const [searchQuery, setSearchQuery] = useState('')

  const searchResults = useMemo(
    () => searchHelpManualSections(HELP_MANUAL_SECTIONS, searchQuery),
    [searchQuery]
  )

  const activeSection = useMemo((): HelpManualSection | null => {
    if (searchQuery.trim() && searchResults.length > 0) {
      return searchResults[0]?.section ?? null
    }
    return findHelpManualSectionById(HELP_MANUAL_SECTIONS, activeSectionId)
  }, [activeSectionId, searchQuery, searchResults])

  const handleSelectSection = (id: string) => {
    setSearchQuery('')
    setActiveSectionId(id)
  }

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-surface">
      <HelpManualTitleBar query={searchQuery} onQueryChange={setSearchQuery} />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <HelpManualSidebar
          sections={HELP_MANUAL_SECTIONS}
          activeSectionId={activeSection?.id ?? activeSectionId}
          searchQuery={searchQuery}
          searchResults={searchResults}
          onSelect={handleSelectSection}
        />
        <HelpManualContent
          section={activeSection}
          searchQuery={searchQuery}
          emptySearch={Boolean(searchQuery.trim()) && searchResults.length === 0}
        />
      </div>
    </div>
  )
}
