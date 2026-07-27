import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/ipc/types'
import type { PersistedExpertConversations } from '@shared/types/expert'
import { getExpertChatService } from '../../services/ExpertChatService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail(error: string): IPCResponse {
  return { success: false, error }
}

export function registerExpertHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.EXPERT_LOAD_CONVERSATIONS, async () => {
    try {
      const data = await getExpertChatService().loadConversations()
      return ok(data)
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })

  ipcMain.handle(
    IPC_CHANNELS.EXPERT_SAVE_CONVERSATIONS,
    async (_, data: PersistedExpertConversations) => {
      try {
        await getExpertChatService().saveConversations(data)
        return ok(undefined as void)
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err))
      }
    }
  )
}
