import type { FileTreeNode } from '@shared/types/file-tree'
import { toProjectRelativePath } from '@renderer/services/preview/previewPath'

export interface CanvasHtmlInfo {
  /** Absolute file path */
  path: string
  /** Display name (custom title from htmlDisplayNames, else file basename) */
  displayName: string
  /** Project-relative POSIX path (for grouping/sorting) */
  relativePath: string
}

function isHtmlNode(node: FileTreeNode): boolean {
  if (node.type !== 'file') return false
  const ext = (node.extension ?? node.name.split('.').pop() ?? '').toLowerCase()
  return ext === 'html' || ext === '.html'
}

function basenameWithoutExt(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(0, dot) : name
}

/**
 * Recursively walk the file tree and collect every .html file under the project.
 * Order: directory-first DFS to keep sibling pages adjacent in the canvas grid.
 */
export function collectProjectHtmlFiles(
  tree: FileTreeNode[],
  projectRoot: string | null,
  htmlDisplayNames: Record<string, string>
): CanvasHtmlInfo[] {
  if (!projectRoot) return []
  const out: CanvasHtmlInfo[] = []

  const walk = (nodes: FileTreeNode[]): void => {
    const dirs: FileTreeNode[] = []
    const files: FileTreeNode[] = []
    for (const node of nodes) {
      if (node.type === 'directory') dirs.push(node)
      else files.push(node)
    }
    for (const file of files) {
      if (!isHtmlNode(file)) continue
      const customTitle = htmlDisplayNames[file.path]?.trim()
      out.push({
        path: file.path,
        displayName: customTitle && customTitle.length > 0 ? customTitle : basenameWithoutExt(file.name),
        relativePath: toProjectRelativePath(projectRoot, file.path)
      })
    }
    for (const dir of dirs) {
      if (dir.children && dir.children.length > 0) walk(dir.children)
    }
  }

  walk(tree)
  return out
}
