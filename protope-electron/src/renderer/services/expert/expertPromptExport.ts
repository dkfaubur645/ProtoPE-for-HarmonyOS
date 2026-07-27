import type { ExpertProfile } from '@shared/types/expert'
import { sanitizeExpertPromptFilename } from '@shared/ai/htmlPageNaming'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'

function buildExpertPromptEntries(experts: ExpertProfile[]): Array<{ name: string; content: string }> {
  const usedNames = new Set<string>()

  return experts.map((expert) => {
    const base = sanitizeExpertPromptFilename(expert.name)
    let filename = `${base}.txt`
    let index = 2
    while (usedNames.has(filename.toLowerCase())) {
      filename = `${base}-${index}.txt`
      index++
    }
    usedNames.add(filename.toLowerCase())

    return {
      name: filename,
      content: expert.prompt.trim()
    }
  })
}

export async function exportExpertPrompts(
  ipc: IPCClient,
  experts: ExpertProfile[]
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  if (experts.length === 0) {
    return { success: false, error: '暂无专家可导出' }
  }

  const entries = buildExpertPromptEntries(experts)

  if (entries.length === 1) {
    const result = await ipc.saveContent({
      content: entries[0].content,
      defaultName: entries[0].name.replace(/\.txt$/i, ''),
      extension: 'txt'
    })
    if (!result.success) {
      if (result.error === 'Cancelled') return { success: false, cancelled: true }
      return { success: false, error: result.error ?? '导出失败' }
    }
    return { success: true }
  }

  const result = await ipc.saveZipEntries({
    entries,
    defaultName: '专家提示词'
  })

  if (!result.success) {
    if (result.error === 'Cancelled') return { success: false, cancelled: true }
    return { success: false, error: result.error ?? '导出失败' }
  }

  return { success: true }
}
