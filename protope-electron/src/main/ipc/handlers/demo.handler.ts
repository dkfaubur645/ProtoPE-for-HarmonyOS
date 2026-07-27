import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse, DemoPingResult, AppInfo } from '@shared/ipc/types'
import { APP_NAME, APP_VERSION } from '@shared/constants'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

export function registerDemoHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.DEMO_PING, (_, message: string): IPCResponse<DemoPingResult> => {
    return ok({
      message: `Pong: ${message}`,
      platform: process.platform,
      timestamp: Date.now(),
      electronVersion: process.versions.electron
    })
  })

  ipcMain.handle(IPC_CHANNELS.DEMO_GET_APP_INFO, (): IPCResponse<AppInfo> => {
    return ok({
      name: APP_NAME,
      version: APP_VERSION,
      platform: process.platform,
      arch: process.arch
    })
  })
}
