import type { FileTreeNode, FlatTreeItem } from '@shared/types/file-tree'

export const ROOT_DROP_ID = '__protope_root_drop__'

/** Normalize path for comparison (renderer-safe) */
export function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '')
}

export function pathsEqual(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b)
}

/** Check if a path is expanded, matching keys with path normalization */
export function isPathExpanded(
  path: string,
  expandedPaths: Set<string> | Record<string, boolean>
): boolean {
  if (expandedPaths instanceof Set) {
    for (const key of expandedPaths) {
      if (pathsEqual(key, path)) return true
    }
    return false
  }
  for (const key of Object.keys(expandedPaths)) {
    if (expandedPaths[key] && pathsEqual(key, path)) return true
  }
  return false
}

/** Flatten tree to visible rows based on expanded paths */
export function filterTreeForDisplay(
  nodes: FileTreeNode[],
  options: { htmlOnly?: boolean }
): FileTreeNode[] {
  const { htmlOnly = false } = options
  if (!htmlOnly) return nodes

  const recurse = (list: FileTreeNode[]): FileTreeNode[] => {
    const result: FileTreeNode[] = []
    for (const node of list) {
      if (node.type === 'file') {
        const ext = node.extension?.toLowerCase()
        if (ext === '.html' || ext === '.htm') result.push(node)
        continue
      }

      const children = recurse(node.children ?? [])
      if (children.length === 0) {
        // html-only 模式下隐藏不含 html 子节点的空文件夹
        continue
      }
      result.push({ ...node, children })
    }
    return result
  }

  return recurse(nodes)
}

export function flattenVisibleTree(
  nodes: FileTreeNode[],
  expandedPaths: Set<string>,
  depth = 0
): FlatTreeItem[] {
  const result: FlatTreeItem[] = []

  for (const node of nodes) {
    const isExpanded = isPathExpanded(node.path, expandedPaths)

    result.push({
      id: node.id,
      name: node.name,
      path: node.path,
      type: node.type,
      extension: node.extension,
      depth,
      hasChildren: node.type === 'directory',
      isExpanded
    })

    if (node.type === 'directory' && isExpanded) {
      if (node.children?.length) {
        result.push(...flattenVisibleTree(node.children, expandedPaths, depth + 1))
      } else {
        result.push({
          id: `${node.path}__empty_drop__`,
          name: '',
          path: node.path,
          type: 'directory',
          depth: depth + 1,
          hasChildren: false,
          isExpanded: false,
          isEmptyFolderDropZone: true
        })
      }
    }
  }

  return result
}

/** Check if target is descendant of ancestor (for drag validation) */
export function isDescendant(ancestorPath: string, targetPath: string): boolean {
  const ancestor = normalizePath(ancestorPath)
  const target = normalizePath(targetPath)
  if (ancestor === target) return true
  return target.startsWith(ancestor + '/')
}

/** Get parent directory from path */
export function getParentPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  if (idx <= 0) return normalized
  return filePath.includes('\\')
    ? filePath.slice(0, filePath.lastIndexOf('\\'))
    : normalized.slice(0, idx)
}

/** Join path segments (cross-platform safe for renderer) */
export function joinPath(...parts: string[]): string {
  const filtered = parts.filter(Boolean)
  if (filtered.length === 0) return ''
  const sep = filtered[0].includes('\\') ? '\\' : '/'
  return filtered.join(sep)
}

/** Generate unique name like "name.ext", "name-2.ext" */
export function uniqueName(base: string, existing: Set<string>): string {
  if (!existing.has(base)) return base
  const dot = base.lastIndexOf('.')
  const stem = dot > 0 ? base.slice(0, dot) : base
  const ext = dot > 0 ? base.slice(dot) : ''
  let i = 2
  while (existing.has(`${stem}-${i}${ext}`)) i++
  return `${stem}-${i}${ext}`
}

/** Resolve parent path for sibling name collection */
export function resolveParentForSiblings(
  parentPath: string,
  rootPath: string
): string | null {
  if (pathsEqual(parentPath, rootPath)) return null
  return parentPath
}

/** Collect all file/folder names in a directory from tree */
export function collectSiblingNames(
  tree: FileTreeNode[],
  parentPath: string,
  rootPath: string
): Set<string> {
  const names = new Set<string>()
  const parentKey = resolveParentForSiblings(parentPath, rootPath)

  if (parentKey === null) {
    for (const node of tree) names.add(node.name)
    return names
  }

  const findDir = (nodes: FileTreeNode[]): FileTreeNode[] | null => {
    for (const node of nodes) {
      if (pathsEqual(node.path, parentKey)) return node.children ?? []
      if (node.children) {
        const found = findDir(node.children)
        if (found) return found
      }
    }
    return null
  }

  const siblings = findDir(tree) ?? []
  for (const node of siblings) names.add(node.name)
  return names
}

/** Pick a non-conflicting destination when moving/copying */
export function resolveUniqueDestinationPath(
  destinationPath: string,
  sourcePath: string,
  tree: FileTreeNode[],
  rootPath: string
): string {
  const parentDir = getParentPath(destinationPath)
  const fileName = destinationPath.split(/[/\\]/).pop() ?? ''
  const siblings = collectSiblingNames(tree, parentDir, rootPath)
  const normalizedSource = normalizePath(sourcePath)

  if (!siblings.has(fileName) || normalizePath(destinationPath) === normalizedSource) {
    return destinationPath
  }

  siblings.delete(sourcePath.split(/[/\\]/).pop() ?? '')
  const unique = uniqueName(fileName, siblings)
  return joinPath(parentDir, unique)
}
