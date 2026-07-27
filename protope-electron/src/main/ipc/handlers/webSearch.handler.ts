import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { WebSearchRequest } from '@shared/types/webSearch'
import { searchWeb, testWebSearchConnection } from '../../ai/webSearch/WebSearchService'

function ok<T>(data: T) {
  return { success: true as const, data }
}

function fail(error: string) {
  return { success: false as const, error }
}

export function registerWebSearchHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.WEB_SEARCH, async (_, request: WebSearchRequest) => {
    try {
      const data = await searchWeb(request)
      return ok(data)
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WEB_SEARCH_TEST, async (_, request: WebSearchRequest) => {
    try {
      const data = await testWebSearchConnection(request)
      return ok(data)
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })
}
