import { ipcMain, shell } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse, ProjectTree } from '@shared/types/file-tree'
import { fileService } from '../../services/FileService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail(error: string): IPCResponse {
  return { success: false, error }
}

export function registerFileHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.FILE_READ, async (_, filePath: string) => {
    try {
      const content = await fileService.readFile(filePath)
      return ok({ path: filePath, content })
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_READ_BINARY, async (_, filePath: string) => {
    try {
      const buffer = await fileService.readBinaryFile(filePath)
      const ext = filePath.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
      const mimeByExt: Record<string, string> = {
        woff2: 'font/woff2',
        woff: 'font/woff',
        ttf: 'font/ttf',
        otf: 'font/otf',
        eot: 'application/vnd.ms-fontobject',
        svg: 'image/svg+xml',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        gif: 'image/gif',
        webp: 'image/webp'
      }
      return ok({
        path: filePath,
        base64: buffer.toString('base64'),
        contentType: mimeByExt[ext] ?? 'application/octet-stream'
      })
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_WRITE, async (_, payload) => {
    try {
      await fileService.writeFile(payload.path, payload.content)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_WRITE_BINARY, async (_, payload) => {
    try {
      await fileService.writeBinaryFile(payload.path, Buffer.from(payload.base64, 'base64'))
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_DELETE, async (_, targetPath: string) => {
    try {
      await fileService.deletePath(targetPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_RENAME, async (_, payload) => {
    try {
      await fileService.renamePath(payload.oldPath, payload.newPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_MOVE, async (_, payload) => {
    try {
      await fileService.movePath(payload.sourcePath, payload.destinationPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_COPY, async (_, payload) => {
    try {
      await fileService.copyPath(payload.sourcePath, payload.destinationPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_CREATE, async (_, payload) => {
    try {
      await fileService.createFile(payload.path, payload.content ?? '')
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_CREATE_DIR, async (_, dirPath: string) => {
    try {
      await fileService.createDirectory(dirPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_LIST_TREE, async (_, rootPath: string) => {
    try {
      const nodes = await fileService.listTree(rootPath)
      const tree: ProjectTree = { root: rootPath, nodes }
      return ok(tree)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_STAT, async (_, targetPath: string) => {
    try {
      const stat = await fileService.statPath(targetPath)
      return ok(stat)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_OPEN_PATH, async (_, targetPath: string) => {
    try {
      const errorMessage = await shell.openPath(targetPath)
      if (errorMessage) {
        return fail(errorMessage)
      }
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.FILE_SHOW_IN_FOLDER, async (_, targetPath: string) => {
    try {
      shell.showItemInFolder(targetPath)
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })
}
