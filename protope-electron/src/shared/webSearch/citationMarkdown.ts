import { splitMarkdownProtectedRegions } from '@shared/markdown/protectedRegions'

export const CITATION_HREF_PREFIX = '#protope-cite-'

const CITATION_HREF_PATTERN = /^#protope-cite-(\d+)$/

export function parseCitationHref(href: string | undefined): number | null {
  if (!href) return null
  const match = CITATION_HREF_PATTERN.exec(href)
  if (!match) return null
  const index = Number.parseInt(match[1]!, 10)
  return Number.isFinite(index) && index > 0 ? index : null
}

/** Replace [1][2] with synthetic markdown links outside fenced code / display math. */
export function injectCitationLinks(content: string): string {
  if (!content) return content

  const parts = splitMarkdownProtectedRegions(content)
  return parts
    .map((part) => {
      if (part.protected) return part.text
      return part.text.replace(/\[(\d+)\](?!\()/g, (_, num: string) => {
        return `[${num}](${CITATION_HREF_PREFIX}${num})`
      })
    })
    .join('')
}
