import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import type { FileTreeNode } from '@shared/types/file-tree'

export async function loadProjectWebFiles(
  ipc: IPCClient,
  rootPath: string
): Promise<Array<{ path: string; content: string }>> {
  const treeResult = await ipc.listTree(rootPath)
  if (!treeResult.success || !treeResult.data) return []

  const files: Array<{ path: string; content: string }> = []

  const collect = async (nodes: FileTreeNode[]) => {
    for (const node of nodes) {
      if (node.type === 'file' && /\.(html|css|js)$/i.test(node.name)) {
        const result = await ipc.readFile(node.path)
        if (result.success && result.data) {
          const rel = node.path.startsWith(rootPath)
            ? node.path.slice(rootPath.length).replace(/^[/\\]/, '')
            : node.name
          files.push({ path: rel, content: result.data.content })
        }
      }
      if (node.children) await collect(node.children)
    }
  }

  await collect(treeResult.data.nodes)
  return files
}
