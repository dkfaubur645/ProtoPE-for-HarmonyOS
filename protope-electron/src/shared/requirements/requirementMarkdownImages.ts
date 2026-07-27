import { PROJECT_META_DIR, REQUIREMENTS_ATTACHMENTS_DIR } from '@shared/constants'

const ATTACHMENTS_PREFIX = `${PROJECT_META_DIR}/${REQUIREMENTS_ATTACHMENTS_DIR}/`

/** Normalize preview-server or absolute URLs back to project-relative attachment paths. */
export function normalizeRequirementMarkdownImages(markdown: string): string {
  return markdown.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
    const relative = extractAttachmentRelativePath(url.trim())
    if (relative) return `![${alt}](${relative})`
    return match
  })
}

/** Resolve relative attachment paths to preview URLs for display in the editor. */
export function resolveRequirementMarkdownImages(
  markdown: string,
  resolveUrl: (relativePath: string) => string | null
): string {
  return markdown.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
    const trimmed = url.trim()
    const relative = extractAttachmentRelativePath(trimmed)
    if (relative) {
      const resolved = resolveUrl(relative)
      if (resolved) return `![${alt}](${resolved})`
    }
    return match
  })
}

export function toRequirementImageMarkdownRef(relativeAttachmentPath: string): string {
  return relativeAttachmentPath.replace(/\\/g, '/')
}

function extractAttachmentRelativePath(url: string): string | null {
  let normalized = url.replace(/\\/g, '/')
  try {
    normalized = decodeURIComponent(normalized)
  } catch {
    // keep raw when malformed
  }

  const protopeIdx = normalized.indexOf(`/${PROJECT_META_DIR}/${REQUIREMENTS_ATTACHMENTS_DIR}/`)
  if (protopeIdx >= 0) {
    return normalized.slice(protopeIdx + 1)
  }

  if (normalized.startsWith(`${PROJECT_META_DIR}/${REQUIREMENTS_ATTACHMENTS_DIR}/`)) {
    return normalized
  }

  if (normalized.startsWith(ATTACHMENTS_PREFIX)) {
    return normalized
  }

  return null
}
