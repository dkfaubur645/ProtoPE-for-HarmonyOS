import type { AttachedFileContent, AttachedFileTag } from '@shared/types/ai'
import type { FileTreeNode } from '@shared/types/file-tree'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import {
  buildBinaryAttachmentContent,
  detectAttachmentLanguage,
  isReadableChatAttachmentName,
  isSupportedChatAttachmentName
} from '@renderer/services/chat/attachmentFileSupport'

const WEB_FILE_NAMES = ['index.html', 'styles.css', 'style.css', 'script.js'] as const

function projectDirFromElementPath(tagPath: string): string | null {
  const hashIndex = tagPath.indexOf('#')
  const filePath = hashIndex >= 0 ? tagPath.slice(0, hashIndex) : tagPath
  if (!filePath) return null
  const normalized = filePath.replace(/\\/g, '/')
  const slash = normalized.lastIndexOf('/')
  return slash >= 0 ? normalized.slice(0, slash) : null
}

async function resolveFileContent(
  ipc: IPCClient,
  path: string,
  name: string
): Promise<string | null> {
  if (isReadableChatAttachmentName(name)) {
    const result = await ipc.readFile(path)
    return result.success && result.data ? result.data.content : null
  }

  const stat = await ipc.statPath(path)
  if (!stat.success || !stat.data?.isFile) return null
  return buildBinaryAttachmentContent(path, name, stat.data.size)
}

async function attachProjectWebFilesFromDir(
  ipc: IPCClient,
  dirPath: string,
  results: AttachedFileContent[],
  seenPaths: Set<string>
): Promise<void> {
  for (const name of WEB_FILE_NAMES) {
    const filePath = `${dirPath}/${name}`.replace(/\/+/g, '/')
    if (seenPaths.has(filePath)) continue

    const result = await ipc.readFile(filePath)
    if (!result.success || !result.data) continue

    seenPaths.add(filePath)
    const rel = filePath.startsWith(dirPath)
      ? filePath.slice(dirPath.length).replace(/^[/\\]/, '')
      : name

    results.push({
      id: `element-context:${filePath}`,
      path: filePath,
      name: rel,
      kind: 'file',
      language: detectAttachmentLanguage(name),
      content: result.data.content
    })
  }
}

async function collectDirectoryFiles(
  nodes: FileTreeNode[],
  ipc: IPCClient,
  folderTag: AttachedFileTag,
  results: AttachedFileContent[]
): Promise<void> {
  for (const node of nodes) {
    if (node.type === 'file' && isSupportedChatAttachmentName(node.name)) {
      const content = await resolveFileContent(ipc, node.path, node.name)
      if (!content) continue

      const relative = node.path.startsWith(folderTag.path)
        ? node.path.slice(folderTag.path.length).replace(/^[/\\]/, '')
        : node.name

      results.push({
        id: `${folderTag.id}:${node.path}`,
        path: node.path,
        name: relative ? `${folderTag.name}/${relative}` : folderTag.name,
        kind: 'file',
        language: detectAttachmentLanguage(node.name),
        content
      })
    }

    if (node.children?.length) {
      await collectDirectoryFiles(node.children, ipc, folderTag, results)
    }
  }
}

/** Resolve chat attachment tags into file contents (expands folders). */
export async function resolveAttachedContents(
  tags: AttachedFileTag[],
  ipc: IPCClient
): Promise<AttachedFileContent[]> {
  const results: AttachedFileContent[] = []
  const seenPaths = new Set<string>()

  for (const tag of tags) {
    if (tag.kind === 'element' && tag.elementHtml) {
      results.push({
        ...tag,
        language: 'html',
        content: `Selected element (${tag.elementSelector ?? 'unknown'}):\n${tag.elementHtml}`
      })

      const projectDir = projectDirFromElementPath(tag.path)
      if (projectDir) {
        await attachProjectWebFilesFromDir(ipc, projectDir, results, seenPaths)
      }
      continue
    }

    if (tag.kind === 'directory') {
      const treeResult = await ipc.listTree(tag.path)
      if (treeResult.success && treeResult.data) {
        await collectDirectoryFiles(treeResult.data.nodes, ipc, tag, results)
      }
      continue
    }

    if (!isSupportedChatAttachmentName(tag.name)) continue

    const content = await resolveFileContent(ipc, tag.path, tag.name)
    if (!content) continue
    seenPaths.add(tag.path)

    results.push({
      ...tag,
      kind: 'file',
      language: tag.language ?? detectAttachmentLanguage(tag.name),
      content
    })
  }

  return results
}
