import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { saveChatHistory } from '@renderer/services/chat/chatHistory'
import { saveRequirements } from '@renderer/services/requirements/requirementsPersistence'
import { flushRequirementDraft } from '@renderer/services/requirements/requirementDraftFlush'

type SaveFileFn = (tabId: string) => Promise<boolean>

export async function persistProjectWorkspace(
  ipc: IPCClient,
  saveFile: SaveFileFn
): Promise<number> {
  await flushRequirementDraft()

  const tabs = useEditorStore.getState().tabs
  let saved = 0

  for (const tab of tabs) {
    if (tab.isDirty) {
      const ok = await saveFile(tab.id)
      if (ok) saved++
    }
  }

  const rootPath = useFileTreeStore.getState().rootPath
  if (rootPath) {
    await saveRequirements(ipc, rootPath, useRequirementsStore.getState().items)
    await saveChatHistory(ipc, rootPath, useChatStore.getState().messages)
  }

  return saved
}
