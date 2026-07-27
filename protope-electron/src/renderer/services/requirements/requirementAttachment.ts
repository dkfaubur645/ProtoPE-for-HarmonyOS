import { joinPath } from '@renderer/components/file-tree/tree-utils'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import type { RequirementAttachment } from '@shared/types/requirements'

export async function downloadRequirementAttachment(
  ipc: IPCClient,
  projectRoot: string,
  attachment: RequirementAttachment
): Promise<boolean> {
  const sourcePath = joinPath(projectRoot, attachment.path)
  const result = await ipc.saveFileAs({
    sourcePath,
    defaultName: attachment.name
  })
  return Boolean(result.success && result.data?.path)
}
