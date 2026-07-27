import { ipcMain, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/ipc/types'
import { getUserPreferencesService } from '../../services/UserPreferencesService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail(error: string): IPCResponse {
  return { success: false, error }
}

function broadcastPreferenceChange(key: string, value: string | null, sourceWebContentsId: number): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue
    if (win.webContents.id === sourceWebContentsId) continue
    win.webContents.send(IPC_CHANNELS.PREFERENCES_CHANGED, { key, value })
  }
}

export function registerPreferencesHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.PREFERENCES_GET, async (_, key: string) => {
    try {
      const value = await getUserPreferencesService().get(key)
      return ok({ value })
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PREFERENCES_SET, async (event, key: string, value: string) => {
    try {
      await getUserPreferencesService().set(key, value)
      broadcastPreferenceChange(key, value, event.sender.id)
      return ok(undefined as void)
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PREFERENCES_REMOVE, async (event, key: string) => {
    try {
      await getUserPreferencesService().remove(key)
      broadcastPreferenceChange(key, null, event.sender.id)
      return ok(undefined as void)
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err))
    }
  })
}
