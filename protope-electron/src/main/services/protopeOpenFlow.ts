import { dialog, type BrowserWindow } from 'electron'
import type { IPCResponse } from '@shared/types/file-tree'
import type { OpenProjectResult } from '@shared/types/protopePackage'
import { getProjectService } from './ProjectService'
import { startPreviewServerForProject } from './PreviewServerService'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

export async function runProtopeOpenDialog(
  win: BrowserWindow | null,
  documentPath?: string
): Promise<IPCResponse<OpenProjectResult>> {
  try {
    let targetPath = documentPath

    if (!targetPath) {
      const openOptions = {
        title: '打开项目',
        buttonLabel: '打开',
        filters: [{ name: 'ProtoPE 项目', extensions: ['protope', 'protopep'] }],
        properties: ['openFile'] as Array<'openFile'>
      }
      const openResult = win
        ? await dialog.showOpenDialog(win, openOptions)
        : await dialog.showOpenDialog(openOptions)

      if (openResult.canceled || !openResult.filePaths[0]) {
        return fail('已取消')
      }

      targetPath = openResult.filePaths[0]
    }

    const meta = await getProjectService().openDocument(targetPath)
    getProjectService().setCurrentProject(meta)
    await startPreviewServerForProject(meta.path)

    return ok({ meta, exportMode: meta.exportMode })
  } catch (err) {
    return fail(String(err))
  }
}
