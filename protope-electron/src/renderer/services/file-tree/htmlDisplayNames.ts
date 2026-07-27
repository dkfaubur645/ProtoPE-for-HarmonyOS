import type { FileTreeNode } from '@shared/types/file-tree'
import { extractHtmlDisplayName } from '@shared/ai/htmlPageNaming'

export function collectHtmlFilePaths(nodes: FileTreeNode[]): string[] {
  const paths: string[] = []

  function walk(list: FileTreeNode[]) {
    for (const node of list) {
      if (node.type === 'file' && node.extension?.toLowerCase() === '.html') {
        paths.push(node.path)
      }
      if (node.children?.length) walk(node.children)
    }
  }

  walk(nodes)
  return paths
}

export function buildDisplayNameFromContent(
  filePath: string,
  content: string
): string | null {
  const label = extractHtmlDisplayName(filePath, content)
  const basename = filePath.split(/[/\\]/).pop() ?? filePath
  if (label === basename) return null
  return label
}

export function buildDisplayNamesFromContents(
  entries: Array<{ path: string; content: string }>
): Record<string, string> {
  const map: Record<string, string> = {}
  for (const entry of entries) {
    const label = buildDisplayNameFromContent(entry.path, entry.content)
    if (label) map[entry.path] = label
  }
  return map
}
