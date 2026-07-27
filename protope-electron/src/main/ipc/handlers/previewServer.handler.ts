import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'
import type {
  PreviewServerInfo,
  PreviewServerSetOverridePayload
} from '@shared/types/previewServer'
import { getProjectService } from '../../services/ProjectService'
import {
  previewServerService,
  startPreviewServerForProject,
  stopPreviewServer
} from '../../services/PreviewServerService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export function registerPreviewServerHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.PREVIEW_SERVER_START, async (_event, projectRoot?: string) => {
    try {
      const root = projectRoot ?? getProjectService().getCurrentProject()?.path
      if (!root) return fail('没有打开的项目')
      const info = await startPreviewServerForProject(root)
      return ok(info)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PREVIEW_SERVER_STOP, async () => {
    try {
      await stopPreviewServer()
      return ok(undefined)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PREVIEW_SERVER_GET_INFO, async () => {
    const info = previewServerService.getInfo()
    return ok<PreviewServerInfo | null>(info)
  })

  ipcMain.handle(
    IPC_CHANNELS.PREVIEW_SERVER_SET_OVERRIDE,
    async (_event, payload: PreviewServerSetOverridePayload) => {
      try {
        previewServerService.setOverride(payload.relativePath, payload.content)
        return ok(undefined)
      } catch (err) {
        return fail(String(err))
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.PREVIEW_SERVER_CLEAR_OVERRIDES, async () => {
    try {
      previewServerService.clearOverrides()
      return ok(undefined)
    } catch (err) {
      return fail(String(err))
    }
  })
}
