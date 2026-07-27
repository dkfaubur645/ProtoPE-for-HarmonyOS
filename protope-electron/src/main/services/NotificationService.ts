import { Notification, BrowserWindow, type WebContents } from 'electron'
import type { NotificationPayload } from '@shared/types/notification'

export function showAppNotification(
  payload: NotificationPayload,
  sourceWebContents?: WebContents
): void {
  if (!Notification.isSupported()) return

  const notification = new Notification({
    title: payload.title,
    body: payload.body,
    silent: payload.silent ?? false
  })

  notification.on('click', () => {
    if (!sourceWebContents || sourceWebContents.isDestroyed()) return
    const win = BrowserWindow.fromWebContents(sourceWebContents)
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })

  notification.show()
}
