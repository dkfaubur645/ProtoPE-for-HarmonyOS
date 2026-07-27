export function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '')
}

export function joinPath(...parts: string[]): string {
  const filtered = parts.filter(Boolean)
  if (filtered.length === 0) return ''

  const useBackslash = filtered.some((p) => p.includes('\\'))
  const sep = useBackslash ? '\\' : '/'

  const segments: string[] = []
  for (const part of filtered) {
    const pieces = part.replace(/\\/g, '/').split('/').filter(Boolean)
    for (const piece of pieces) {
      if (piece === '.') continue
      if (piece === '..') {
        segments.pop()
        continue
      }
      segments.push(piece)
    }
  }

  let joined = segments.join(sep)
  if (partStartsAbsolute(filtered[0])) {
    joined = (filtered[0].includes('\\') ? '' : '/') + joined
  }
  return joined
}

function partStartsAbsolute(part: string): boolean {
  return part.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(part)
}

export function getParentPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  if (idx <= 0) return normalized
  return filePath.includes('\\')
    ? filePath.slice(0, filePath.lastIndexOf('\\'))
    : normalized.slice(0, idx)
}

export function isPathInsideProject(filePath: string, projectRoot: string): boolean {
  const norm = normalizePath(filePath)
  const root = normalizePath(projectRoot)
  return norm === root || norm.startsWith(`${root}/`)
}

/** Skip URLs that cannot or should not be loaded from the local project. */
export function isExternalUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed || trimmed.startsWith('#')) return true
  if (/^(data:|blob:|javascript:|mailto:|tel:)/i.test(trimmed)) return true
  if (/^https?:/i.test(trimmed) || trimmed.startsWith('//')) return true
  return false
}

/**
 * Resolve an HTML attribute URL (href/src) to a project file path.
 * Supports relative, parent-relative, site-root (/), and absolute filesystem paths.
 */
export function resolveHtmlAssetPath(
  htmlFilePath: string,
  projectRoot: string,
  rawUrl: string
): string | null {
  const url = rawUrl.trim().split('#')[0].split('?')[0]
  if (isExternalUrl(url)) return null

  const normRoot = normalizePath(projectRoot)

  if (/^[a-zA-Z]:[\\/]/.test(url)) {
    const abs = normalizePath(url)
    return isPathInsideProject(abs, normRoot) ? abs : null
  }

  if (url.startsWith('/')) {
    const asAbsolute = normalizePath(url)
    if (isPathInsideProject(asAbsolute, normRoot)) {
      return asAbsolute
    }
    const fromProjectRoot = normalizePath(joinPath(projectRoot, url.slice(1)))
    return isPathInsideProject(fromProjectRoot, normRoot) ? fromProjectRoot : null
  }

  const htmlDir = getParentPath(htmlFilePath)
  const resolved = normalizePath(joinPath(htmlDir, url))
  return isPathInsideProject(resolved, normRoot) ? resolved : null
}

export function resolveCssImportPath(
  cssFilePath: string,
  projectRoot: string,
  importUrl: string
): string | null {
  return resolveHtmlAssetPath(cssFilePath, projectRoot, importUrl)
}
