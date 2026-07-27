import type { FileTreeNode } from '@shared/types/file-tree'

/** Find the first index.html in the project tree (prefers shallow matches). */
export function findDefaultHtmlPath(nodes: FileTreeNode[]): string | null {
  function walk(list: FileTreeNode[]): string | null {
    for (const node of list) {
      if (node.type === 'file' && node.name.toLowerCase() === 'index.html') {
        return node.path
      }
      if (node.children?.length) {
        const nested = walk(node.children)
        if (nested) return nested
      }
    }
    return null
  }

  return walk(nodes)
}
