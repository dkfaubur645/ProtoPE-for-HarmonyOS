import { joinPath, normalizePath } from '@shared/preview/resolveHtmlAssetPath'

const WORKSPACES_MARKER = '/workspaces/'

function isAbsolutePath(path: string): boolean {
  return /^([a-zA-Z]:|[/\\])/.test(path)
}

function looksLikeAbsoluteFragment(path: string): boolean {
  if (isAbsolutePath(path)) return true
  if (/^Users\//i.test(path)) return true
  if (path.includes(WORKSPACES_MARKER)) return true
  return false
}

/**
 * Normalize any stored page path to a project-relative path (e.g. index.html, pages/about.html).
 */
export function extractRelativePagePath(pagePath: string, projectRoot: string): string {
  const normRoot = normalizePath(projectRoot)
  const normPath = normalizePath(pagePath)

  if (normPath.startsWith(`${normRoot}/`)) {
    return normPath.slice(normRoot.length + 1)
  }

  const markerIdx = normPath.lastIndexOf(WORKSPACES_MARKER)
  if (markerIdx !== -1) {
    const afterWorkspaceId = normPath.slice(markerIdx + WORKSPACES_MARKER.length)
    const slashIdx = afterWorkspaceId.indexOf('/')
    if (slashIdx !== -1 && slashIdx < afterWorkspaceId.length - 1) {
      return afterWorkspaceId.slice(slashIdx + 1)
    }
  }

  if (!looksLikeAbsoluteFragment(normPath)) {
    return normPath
  }

  const parts = normPath.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? normPath
}

/**
 * Resolve a stored requirement page path against the current project root.
 * Supports relative paths and legacy absolute paths from previous workspace sessions.
 */
export function resolvePagePathForProject(pagePath: string, projectRoot: string): string {
  const normRoot = normalizePath(projectRoot)
  const normPath = normalizePath(pagePath)

  if (normPath.startsWith(`${normRoot}/`) || normPath === normRoot) {
    return normPath
  }

  const relative = extractRelativePagePath(pagePath, projectRoot)
  return joinPath(projectRoot, relative)
}

export function toRelativePagePath(pagePath: string, projectRoot: string): string {
  return extractRelativePagePath(pagePath, projectRoot)
}
