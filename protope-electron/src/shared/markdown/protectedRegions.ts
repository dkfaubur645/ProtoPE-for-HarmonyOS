export interface MarkdownRegion {
  text: string
  protected: boolean
}

/** Fenced code, display math ($$), and inline code spans should skip markdown transforms. */
const PROTECTED_REGION_PATTERN = /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|`[^`\n]+`)/g

export function splitMarkdownProtectedRegions(content: string): MarkdownRegion[] {
  const parts: MarkdownRegion[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = PROTECTED_REGION_PATTERN.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: content.slice(lastIndex, match.index), protected: false })
    }
    parts.push({ text: match[0], protected: true })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < content.length) {
    parts.push({ text: content.slice(lastIndex), protected: false })
  }

  return parts.length ? parts : [{ text: content, protected: false }]
}
