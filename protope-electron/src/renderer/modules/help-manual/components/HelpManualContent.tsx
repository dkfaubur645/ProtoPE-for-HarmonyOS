import { useMemo, type ReactNode } from 'react'
import type { HelpManualSection } from '../helpManualData'

interface HelpManualContentProps {
  section: HelpManualSection | null
  searchQuery: string
  emptySearch: boolean
}

function highlightText(text: string, query: string): ReactNode {
  const normalized = query.trim()
  if (!normalized) return text

  const lowerText = text.toLowerCase()
  const lowerQuery = normalized.toLowerCase()
  const index = lowerText.indexOf(lowerQuery)
  if (index < 0) return text

  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-accent/20 text-foreground px-0.5">
        {text.slice(index, index + normalized.length)}
      </mark>
      {text.slice(index + normalized.length)}
    </>
  )
}

export function HelpManualContent({ section, searchQuery, emptySearch }: HelpManualContentProps) {
  const paragraphs = useMemo(() => {
    if (!section) return []
    return section.content.split('\n').filter(Boolean)
  }, [section])

  if (emptySearch) {
    return (
      <main className="flex-1 overflow-y-auto p-6">
        <p className="text-[13px] text-foreground-muted">未找到与「{searchQuery}」相关的内容。</p>
      </main>
    )
  }

  if (!section) {
    return (
      <main className="flex-1 overflow-y-auto p-6">
        <p className="text-[13px] text-foreground-muted">请选择左侧目录条目。</p>
      </main>
    )
  }

  return (
    <main className="flex-1 overflow-y-auto p-6">
      <h1 className="text-[18px] font-semibold text-foreground mb-4">
        {highlightText(section.title, searchQuery)}
      </h1>
      <div className="space-y-3 text-[13px] leading-relaxed text-foreground-muted">
        {paragraphs.map((paragraph, index) => (
          <p key={`${section.id}-${index}`}>{highlightText(paragraph, searchQuery)}</p>
        ))}
      </div>
    </main>
  )
}
