import { dialog, BrowserWindow, ipcMain, type OpenDialogOptions } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'
import { templateLibraryService } from '../../services/TemplateLibraryService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export function registerTemplateHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.TEMPLATE_LIST, async () => {
    try {
      return ok(await templateLibraryService.list())
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.TEMPLATE_ADD, async (event) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions: OpenDialogOptions = {
        title: '添加 ProtoPE 模板',
        properties: ['openFile'],
        filters: [{ name: 'ProtoPE 模板', extensions: ['protopet'] }]
      }
      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return fail('已取消')
      }

      return ok(await templateLibraryService.add(result.filePaths[0]))
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.TEMPLATE_REMOVE, async (_, id: string) => {
    try {
      await templateLibraryService.remove(id)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })
}
