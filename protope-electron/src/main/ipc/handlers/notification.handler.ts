import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'
import type { NotificationPayload } from '@shared/types/notification'
import { showAppNotification } from '../../services/NotificationService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export function registerNotificationHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.NOTIFICATION_SHOW, (event, payload: NotificationPayload) => {
    try {
      showAppNotification(payload, event.sender)
      return ok(undefined)
    } catch (err) {
      return fail(String(err))
    }
  })
}
