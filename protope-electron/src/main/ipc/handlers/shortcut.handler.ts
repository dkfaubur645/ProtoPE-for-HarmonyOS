import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { ShortcutMap } from '@shared/shortcuts/defaults'
import { setRuntimeShortcuts } from '../../shortcuts/shortcutConfig'
import { refreshApplicationMenu } from '../../menu/ApplicationMenu'

export function registerShortcutHandlers(): void {
  ipcMain.on(IPC_CHANNELS.SHORTCUTS_SYNC, (_, shortcuts: ShortcutMap) => {
    setRuntimeShortcuts(shortcuts)
    void refreshApplicationMenu()
  })
}
