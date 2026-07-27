import { normalizePath } from '@shared/preview/resolveHtmlAssetPath'
import type { FileTreeNode } from '@shared/types/file-tree'
import { resolvePagePathForProject, toRelativePagePath } from '@shared/requirements/pagePath'

function pathsEqual(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b)
}

export function relativePagePathsEqual(
  a: string,
  b: string,
  projectRoot: string
): boolean {
  return (
    toRelativePagePath(a, projectRoot).toLowerCase() ===
    toRelativePagePath(b, projectRoot).toLowerCase()
  )
}

function walkHtmlFiles(nodes: FileTreeNode[]): FileTreeNode[] {
  const result: FileTreeNode[] = []
  for (const node of nodes) {
    if (node.type === 'file' && node.name.toLowerCase().endsWith('.html')) {
      result.push(node)
    }
    if (node.children?.length) {
      result.push(...walkHtmlFiles(node.children))
    }
  }
  return result
}

export function resolveRequirementPagePath(
  pagePath: string,
  projectRoot: string,
  tree: FileTreeNode[] = []
): string {
  const direct = resolvePagePathForProject(pagePath, projectRoot)
  const targetRelative = toRelativePagePath(pagePath, projectRoot).toLowerCase()

  const htmlFiles = walkHtmlFiles(tree)
  const exact = htmlFiles.find(
    (node) => toRelativePagePath(node.path, projectRoot).toLowerCase() === targetRelative
  )
  if (exact) return exact.path

  const byAbsolute = htmlFiles.find((node) => pathsEqual(node.path, direct))
  if (byAbsolute) return byAbsolute.path

  const basename = targetRelative.split('/').pop()?.toLowerCase()
  if (basename) {
    const matches = htmlFiles.filter(
      (node) => node.name.toLowerCase() === basename
    )
    if (matches.length === 1) return matches[0].path
  }

  return direct
}
