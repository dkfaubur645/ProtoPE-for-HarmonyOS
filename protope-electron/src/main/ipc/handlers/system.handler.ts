import { ipcMain, session, net } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export function registerSystemHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.PREVIEW_FETCH_EXTERNAL, async (_, rawUrl: string) => {
    try {
      const trimmed = rawUrl.trim()
      const absolute = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed
      if (!/^https?:\/\//i.test(absolute)) {
        return fail('Only http(s) URLs are supported')
      }

      const response = await net.fetch(absolute)
      if (!response.ok) {
        return fail(`HTTP ${response.status}`)
      }

      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() ?? ''
      const buffer = Buffer.from(await response.arrayBuffer())
      const ext = absolute.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
      const textExtensions = new Set(['css', 'js', 'mjs', 'json', 'svg', 'html', 'htm', 'txt', 'xml'])
      const isText =
        contentType.startsWith('text/') ||
        contentType.includes('javascript') ||
        contentType.includes('json') ||
        contentType.includes('xml') ||
        textExtensions.has(ext)

      if (isText) {
        return ok({ content: buffer.toString('utf-8'), contentType })
      }

      return ok({ base64: buffer.toString('base64'), contentType })
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_CLEAR_CACHE, async () => {
    try {
      const defaultSession = session.defaultSession
      await defaultSession.clearCache()
      // Never clear localStorage/indexeddb — user settings live there as a cache
      // and are backed up under userData/user-preferences/.
      await defaultSession.clearStorageData({
        storages: ['cachestorage', 'shadercache', 'websql', 'serviceworkers']
      })
      return ok({ cleared: true })
    } catch (err) {
      return fail(String(err))
    }
  })
}
