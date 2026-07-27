function isHtmlFileName(name: string): boolean {
  const file = name.split('?')[0].split('#')[0].split('/').pop() || ''
  return /\.html?$/i.test(file)
}

/** Extract a project-relative .html href from relative paths or preview-server URLs. */
export function extractPreviewHtmlHref(href: string): string | null {
  const trimmed = String(href || '').trim()
  if (!trimmed || trimmed === '#') return null
  if (/^javascript:/i.test(trimmed)) return null
  if (trimmed.charAt(0) === '#' && trimmed.length > 1) return null

  const relName = trimmed.split('?')[0].split('/').pop() || ''
  if (!/^https?:/i.test(trimmed) && trimmed.indexOf('//') !== 0 && isHtmlFileName(relName)) {
    return trimmed
  }

  try {
    const url = new URL(trimmed, 'http://preview.local/')
    const pathOnly = url.pathname.replace(/^\/+/, '')
    const file = pathOnly.split('/').pop() || ''
    if (isHtmlFileName(file)) {
      return (pathOnly || 'index.html') + url.search + url.hash
    }
  } catch {
    // fall through
  }

  return null
}

/** Extract a prototype .html target from any href (relative, blob, or dev-server URL). */
export function parsePreviewPageHref(href: string): string | null {
  return extractPreviewHtmlHref(href)
}

export function isAllowedPreviewLocation(href: string): boolean {
  if (!href) return true
  if (href === 'about:blank' || href.startsWith('about:srcdoc')) return true
  return parsePreviewPageHref(href) === null
}
