import { useEditorStore } from '@renderer/stores/useEditorStore'

export interface PreviewHrefParts {
  fileHref: string
  search: string
  hash: string
  routeSuffix: string
}

function isHtmlPath(path: string): boolean {
  return stripPreviewRouteSuffix(path).toLowerCase().endsWith('.html')
}

export function splitPreviewHref(href: string): PreviewHrefParts {
  const trimmed = href.trim()
  const hashIndex = trimmed.indexOf('#')
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed
  const hash = hashIndex >= 0 ? trimmed.slice(hashIndex) : ''
  const queryIndex = beforeHash.indexOf('?')
  const fileHref = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  const rawSearch = queryIndex >= 0 ? beforeHash.slice(queryIndex) : ''
  const searchParams = new URLSearchParams(rawSearch.replace(/^\?/, ''))
  searchParams.delete('_protope')
  const normalizedSearch = searchParams.toString()
  const search = normalizedSearch ? `?${normalizedSearch}` : ''

  return {
    fileHref: fileHref || 'index.html',
    search,
    hash,
    routeSuffix: `${search}${hash}`
  }
}

export function stripPreviewRouteSuffix(path: string): string {
  return splitPreviewHref(path).fileHref
}

function appendRouteSuffix(url: string, routeSuffix = ''): string {
  if (!routeSuffix) return url
  const hashIndex = routeSuffix.indexOf('#')
  const beforeHash = hashIndex >= 0 ? routeSuffix.slice(0, hashIndex) : routeSuffix
  const hash = hashIndex >= 0 ? routeSuffix.slice(hashIndex) : ''
  const search = beforeHash.startsWith('?') ? beforeHash.slice(1) : ''
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${search ? `${sep}${search}` : ''}${hash}`
}

export function resolveEffectivePreviewHtmlPath(previewHtmlPath: string | null): string | null {
  if (previewHtmlPath && isHtmlPath(previewHtmlPath)) return previewHtmlPath

  const { activeTabId, tabs } = useEditorStore.getState()
  const active = tabs.find((t) => t.id === activeTabId)
  if (active && isHtmlPath(active.path)) return active.path

  return tabs.find((t) => isHtmlPath(t.path))?.path ?? null
}

export function toProjectRelativePath(projectRoot: string, absolutePath: string): string {
  const normalize = (value: string) => stripPreviewRouteSuffix(value).replace(/\\/g, '/')
  const root = normalize(projectRoot).replace(/\/$/, '')
  const abs = normalize(absolutePath)
  if (abs.startsWith(`${root}/`)) return abs.slice(root.length + 1)
  return abs.split('/').pop() ?? abs
}

export function buildPreviewPageUrl(
  baseUrl: string,
  projectRoot: string,
  htmlPath: string,
  reloadToken?: number,
  routeSuffix = ''
): string {
  const relative = toProjectRelativePath(projectRoot, htmlPath)
  const encoded = relative.split('/').map(encodeURIComponent).join('/')
  const base = `${baseUrl.replace(/\/$/, '')}/${encoded}`
  const withRoute = appendRouteSuffix(base, routeSuffix)
  if (!reloadToken) return withRoute
  const sep = withRoute.includes('?') ? '&' : '?'
  return `${withRoute}${sep}_protope=${reloadToken}`
}
