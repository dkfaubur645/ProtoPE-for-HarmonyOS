import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { PROJECT_META_DIR, TEMPLATE_METADATA_FILENAME } from '@shared/constants'
import type { ProtopeTemplateMetadata } from '@shared/types/template'

export async function loadTemplateMetadata(
  ipc: IPCClient,
  rootPath: string
): Promise<ProtopeTemplateMetadata | null> {
  const normalizedRoot = rootPath.replace(/[\\/]$/, '')
  const templatePath = `${normalizedRoot}/${PROJECT_META_DIR}/${TEMPLATE_METADATA_FILENAME}`
  const result = await ipc.readFile(templatePath)
  if (!result.success || !result.data?.content) return null

  try {
    const parsed = JSON.parse(result.data.content) as ProtopeTemplateMetadata
    if (!parsed.styleSummary) return null
    return parsed
  } catch {
    return null
  }
}
