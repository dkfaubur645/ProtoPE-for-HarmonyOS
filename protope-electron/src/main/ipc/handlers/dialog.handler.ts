import { ipcMain, dialog, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/ipc/types'
import { REQUIREMENT_ATTACHMENT_MAX_BYTES, UPLOADABLE_FILE_DIALOG_EXTENSIONS } from '@shared/constants'
import { fileService } from '../../services/FileService'
import { createZipBufferFromTextEntries } from '../../services/zipArchive'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail(error: string): IPCResponse {
  return { success: false, error }
}

export function registerDialogHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_DIRECTORY, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = {
      properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) {
      return fail('Cancelled')
    }
    return ok(result.filePaths[0])
  })

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_GRANT_DIRECTORY_ACCESS,
    async (event, defaultPath: string) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const options = {
        title: '授予文件夹访问权限',
        message: '请选择项目文件夹，允许 ProtoPE 写入 AI 生成的文件',
        defaultPath,
        properties: ['openDirectory'] as Array<'openDirectory'>
      }
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)
      if (result.canceled || result.filePaths.length === 0) {
        return fail('Cancelled')
      }
      return ok(result.filePaths[0])
    }
  )

  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_FILES, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = {
      properties: ['openFile', 'multiSelections'] as Array<'openFile' | 'multiSelections'>,
      filters: [
        { name: 'Web Files', extensions: ['html', 'css', 'js'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) {
      return fail('Cancelled')
    }
    return ok(result.filePaths)
  })

  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_UPLOAD_FILES, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = {
      title: '上传文件',
      properties: ['openFile', 'multiSelections'] as Array<'openFile' | 'multiSelections'>,
      filters: [
        {
          name: '项目文件',
          extensions: [...UPLOADABLE_FILE_DIALOG_EXTENSIONS]
        },
        { name: 'All Files', extensions: ['*'] }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) {
      return fail('Cancelled')
    }
    return ok(result.filePaths)
  })

  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_ATTACHMENT_FILES, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = {
      title: '选择附件',
      properties: ['openFile', 'multiSelections'] as Array<'openFile' | 'multiSelections'>
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return fail('Cancelled')
    }

    for (const filePath of result.filePaths) {
      const stat = await fileService.statPath(filePath)
      if (!stat.isFile) {
        return fail('只能上传文件')
      }
      if (stat.size > REQUIREMENT_ATTACHMENT_MAX_BYTES) {
        const name = filePath.split(/[/\\]/).pop() ?? filePath
        return fail(`文件「${name}」超过 100MB 大小限制`)
      }
    }

    return ok(result.filePaths)
  })

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_FILE_AS,
    async (event, payload: { sourcePath: string; defaultName?: string }) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const options = { defaultPath: payload.defaultName ?? payload.sourcePath.split(/[/\\]/).pop() }
      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options)
      if (result.canceled || !result.filePath) {
        return fail('Cancelled')
      }
      await fileService.copyPath(payload.sourcePath, result.filePath)
      return ok({ path: result.filePath })
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_CONTENT,
    async (
      event,
      payload: { content: string; defaultName?: string; extension?: string }
    ) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const ext = payload.extension ?? 'doc'
      const defaultPath = payload.defaultName?.endsWith(`.${ext}`)
        ? payload.defaultName
        : `${payload.defaultName ?? 'export'}.${ext}`

      const filterName =
        ext === 'txt' ? '文本文件' : ext === 'doc' ? 'Word 文档' : '文件'

      const result = win
        ? await dialog.showSaveDialog(win, {
            defaultPath,
            filters: [{ name: filterName, extensions: [ext] }]
          })
        : await dialog.showSaveDialog({
            defaultPath,
            filters: [{ name: filterName, extensions: [ext] }]
          })

      if (result.canceled || !result.filePath) {
        return fail('Cancelled')
      }

      await fileService.writeFile(result.filePath, payload.content)
      return ok({ path: result.filePath })
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_BINARY,
    async (
      event,
      payload: { dataBase64: string; defaultName?: string; extension?: string }
    ) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      const ext = payload.extension ?? 'png'
      const defaultPath = payload.defaultName?.endsWith(`.${ext}`)
        ? payload.defaultName
        : `${payload.defaultName ?? 'chart'}.${ext}`

      const filterName =
        ext === 'pdf' ? 'PDF 文档' : ext === 'png' ? 'PNG 图片' : '文件'

      const result = win
        ? await dialog.showSaveDialog(win, {
            defaultPath,
            filters: [{ name: filterName, extensions: [ext] }]
          })
        : await dialog.showSaveDialog({
            defaultPath,
            filters: [{ name: filterName, extensions: [ext] }]
          })

      if (result.canceled || !result.filePath) {
        return fail('Cancelled')
      }

      await fileService.writeBinaryFile(
        result.filePath,
        Buffer.from(payload.dataBase64, 'base64')
      )
      return ok({ path: result.filePath })
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DIALOG_SAVE_ZIP_ENTRIES,
    async (
      event,
      payload: {
        entries: Array<{ name: string; content: string }>
        defaultName?: string
      }
    ) => {
      if (!payload.entries.length) {
        return fail('没有可导出的内容')
      }

      const win = BrowserWindow.fromWebContents(event.sender)
      const ext = 'zip'
      const defaultPath = payload.defaultName?.endsWith(`.${ext}`)
        ? payload.defaultName
        : `${payload.defaultName ?? 'export'}.${ext}`

      const result = win
        ? await dialog.showSaveDialog(win, {
            defaultPath,
            filters: [{ name: 'ZIP 压缩包', extensions: [ext] }]
          })
        : await dialog.showSaveDialog({
            defaultPath,
            filters: [{ name: 'ZIP 压缩包', extensions: [ext] }]
          })

      if (result.canceled || !result.filePath) {
        return fail('Cancelled')
      }

      const buffer = await createZipBufferFromTextEntries(payload.entries)
      await fileService.writeBinaryFile(result.filePath, buffer)
      return ok({ path: result.filePath })
    }
  )
}
