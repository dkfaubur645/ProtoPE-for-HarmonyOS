import { BrowserWindow } from 'electron'
import { windowManager } from './WindowManager'

/** Return a focused window, or reuse / create one when all windows were closed. */
export function getOrCreateTargetWindow(): BrowserWindow {
  const focused = BrowserWindow.getFocusedWindow()
  if (focused && !focused.isDestroyed()) {
    return focused
  }

  const existing = windowManager
    .getAllWindows()
    .filter((win) => !win.isDestroyed())

  if (existing.length > 0) {
    const target = existing[0]!
    if (target.isMinimized()) {
      target.restore()
    }
    target.show()
    target.focus()
    return target
  }

  return windowManager.createWindow()
}
