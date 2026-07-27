/** Strip internal web-search citation tags some models/providers leak into visible text. */
export function stripWebSearchArtifacts(content: string): string {
  if (!content) return content

  return content
    .replace(/<websource\b[^>]*>[\s\S]*?<\/websource>/gi, '')
    .replace(/<web_source\b[^>]*>[\s\S]*?<\/web_source>/gi, '')
    .replace(/<source_group_web_\d+\b[^>]*\/?>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
}

/** Sanitize search snippets before they enter prompts or UI. */
export function sanitizeSearchSnippet(text: string): string {
  return stripWebSearchArtifacts(text).trim()
}
