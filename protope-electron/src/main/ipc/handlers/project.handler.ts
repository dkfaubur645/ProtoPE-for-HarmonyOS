import { ipcMain, dialog, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/types/file-tree'
import type {
  CreateProjectPayload,
  ProjectMeta,
  ProjectPrepareSwitchResult,
  ProjectSaveAllResult,
  SaveProjectResult
} from '@shared/types/project'
import { getProjectService } from '../../services/ProjectService'
import { getProtopePackageService } from '../../services/ProtopePackageService'
import { refreshApplicationMenu } from '../../menu/ApplicationMenu'
import { PREVIEW_LOCKED_READONLY_MESSAGE } from '@shared/project/permissions'
import {
  PROTOPE_IMPORTABLE_PACKAGE_EXTENSIONS,
  PROTOPE_PACKAGE_EXTENSION,
  PROTOPE_PACKAGE_EXTENSIONS,
  PROTOPE_PREVIEW_PACKAGE_EXTENSION,
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION
} from '@shared/constants'
import type { ExportProjectPayload } from '@shared/types/protopePackage'
import { runProtopeOpenDialog } from '../../services/protopeOpenFlow'
import { startPreviewServerForProject } from '../../services/PreviewServerService'
import {
  invokeSaveAllInRenderer,
  queryProjectSwitchState
} from '../../services/projectSwitchFlow'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail<T = void>(error: string): IPCResponse<T> {
  return { success: false, error }
}

function ensureProtopeExtension(filePath: string, extension = PROTOPE_PACKAGE_EXTENSION): string {
  const lower = filePath.toLowerCase()
  if ((PROTOPE_IMPORTABLE_PACKAGE_EXTENSIONS as readonly string[]).some((ext) => lower.endsWith(ext))) {
    return filePath
  }
  return `${filePath}${extension}`
}

export function registerProjectHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.PROJECT_CREATE, async (_event, payload?: CreateProjectPayload) => {
    try {
      const meta = await getProjectService().createUntitledProject(payload)
      getProjectService().setCurrentProject(meta)
      await startPreviewServerForProject(meta.path)
      await refreshApplicationMenu()
      return ok(meta)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_OPEN, async (event, documentPath?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await runProtopeOpenDialog(win, documentPath)
    if (result.success) {
      await refreshApplicationMenu()
    }
    return result
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_CREATE_FROM_TEMPLATE, async (_, templatePath: string) => {
    try {
      const meta = await getProjectService().openDocument(templatePath, { asTemplateCopy: true })
      getProjectService().setCurrentProject(meta)
      await startPreviewServerForProject(meta.path)
      await refreshApplicationMenu()
      return ok({ meta, exportMode: meta.exportMode })
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_SAVE, async (event) => {
    try {
      const current = getProjectService().getCurrentProject()
      if (!current) {
        return fail('没有打开的项目')
      }

      if (current.exportMode === 'preview') {
        return fail(PREVIEW_LOCKED_READONLY_MESSAGE)
      }

      const win = BrowserWindow.fromWebContents(event.sender)
      let documentPath = current.documentPath

      if (!documentPath) {
        const dialogOptions = {
          title: '保存项目',
          defaultPath: `${current.name}${PROTOPE_PACKAGE_EXTENSION}`,
          buttonLabel: '保存',
          filters: [{ name: 'ProtoPE 可编辑项目', extensions: ['protope'] }]
        }
        const result = win
          ? await dialog.showSaveDialog(win, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions)

        if (result.canceled || !result.filePath) {
          return fail('已取消')
        }

        documentPath = ensureProtopeExtension(result.filePath)
      }

      const saved = await getProjectService().saveDocument(documentPath)
      await refreshApplicationMenu()
      return ok(saved)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_GET_RECENT, async () => {
    try {
      const recent = await getProjectService().getRecentProjects()
      return ok(recent)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_EXPORT, async (event, payload: ExportProjectPayload) => {
    try {
      const current = getProjectService().getCurrentProject()
      if (!current) {
        return fail('没有打开的项目')
      }

      if (current.exportMode === 'preview') {
        return fail('此项目以预览模式导出，仅可查看，无法导出或修改')
      }

      const mode = payload?.mode === 'edit' || payload?.mode === 'template' ? payload.mode : 'preview'
      const exportExtension = mode === 'preview'
        ? PROTOPE_PREVIEW_PACKAGE_EXTENSION
        : mode === 'template'
          ? PROTOPE_TEMPLATE_PACKAGE_EXTENSION
          : PROTOPE_PACKAGE_EXTENSION
      if (mode === 'template' && !payload.template) {
        return fail('模板信息不完整')
      }

      const win = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions = {
        title: mode === 'template' ? '导出 ProtoPE 模板' : '导出 ProtoPE 项目',
        defaultPath: `${payload.template?.name || current.name}${exportExtension}`,
        buttonLabel: '保存',
        filters: [
          {
            name: mode === 'preview'
              ? 'ProtoPE 预览项目'
              : mode === 'template'
                ? 'ProtoPE 模板'
                : 'ProtoPE 可编辑项目',
            extensions: mode === 'preview' ? ['protopep'] : mode === 'template' ? ['protopet'] : ['protope']
          }
        ]
      }
      const result = win
        ? await dialog.showSaveDialog(win, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions)

      if (result.canceled || !result.filePath) {
        return fail('已取消')
      }

      const outputPath = ensureProtopeExtension(result.filePath, exportExtension)
      const saved = await getProjectService().saveDocument(outputPath, {
        packageMode: mode,
        template: payload.template
      })
      await refreshApplicationMenu()
      return ok({ exportPath: saved.documentPath })
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_EXPORT_HTML, async (event) => {
    try {
      const current = getProjectService().getCurrentProject()
      if (!current) {
        return fail('没有打开的项目')
      }

      if (current.exportMode === 'preview') {
        return fail(PREVIEW_LOCKED_READONLY_MESSAGE)
      }

      const win = BrowserWindow.fromWebContents(event.sender)
      const dialogOptions = {
        title: '导出 HTML 项目',
        buttonLabel: '导出到此处',
        properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>
      }
      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)

      if (result.canceled || result.filePaths.length === 0) {
        return fail('已取消')
      }

      const exported = await getProjectService().exportHtmlProject(result.filePaths[0])
      return ok(exported)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_CREATE_IN_DIRECTORY, async () => {
    try {
      const meta = await getProjectService().createUntitledProject()
      getProjectService().setCurrentProject(meta)
      await startPreviewServerForProject(meta.path)
      await refreshApplicationMenu()
      return ok(meta)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_PREPARE_SWITCH, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return fail<ProjectPrepareSwitchResult>('无法获取当前窗口')
    try {
      const data = await queryProjectSwitchState(win)
      return ok(data)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_SAVE_ALL, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return fail<ProjectSaveAllResult>('无法获取当前窗口')
    try {
      const data = await invokeSaveAllInRenderer(win)
      return ok(data)
    } catch (err) {
      return fail(String(err))
    }
  })
}

/** Sync current project path when opened from renderer UI */
export function trackProjectOpen(_meta: ProjectMeta): void {
  void refreshApplicationMenu()
}
