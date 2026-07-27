import { ipcMain, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { IPCResponse } from '@shared/ipc/types'
import { windowManager } from '../../windows/WindowManager'
import { getProjectService } from '../../services/ProjectService'
import { DIAGRAM_SOURCE_EXTENSION } from '@shared/constants'
import type { SettingsSection } from '@shared/types/settings'
import path from 'path'

function ok<T>(data: T): IPCResponse<T> {
  return { success: true, data }
}

function fail(error: string): IPCResponse {
  return { success: false, error }
}

function getWindowFromEvent(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender)
}

function buildDiagramTimestamp(): string {
  return new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19)
}

function buildDefaultDiagramPath(projectRoot: string): string {
  return path.join(projectRoot, '图表', `未命名图表_${buildDiagramTimestamp()}${DIAGRAM_SOURCE_EXTENSION}`)
}

function buildStandaloneDiagramPath(): string {
  return `未命名图表_${buildDiagramTimestamp()}${DIAGRAM_SOURCE_EXTENSION}`
}

function isSettingsSection(value: unknown): value is SettingsSection {
  return (
    value === 'general' ||
    value === 'model' ||
    value === 'experts' ||
    value === 'webSearch' ||
    value === 'templates' ||
    value === 'system' ||
    value === 'about'
  )
}

/** Attach maximize/unmaximize listeners to sync state with renderer */
export function attachWindowStateListeners(win: BrowserWindow): void {
  const send = (isMaximized: boolean) => {
    win.webContents.send(IPC_CHANNELS.WINDOW_MAXIMIZE_CHANGED, isMaximized)
  }

  win.on('maximize', () => send(true))
  win.on('unmaximize', () => send(false))
}

export function registerWindowHandlers(): void {
  ipcMain.on(IPC_CHANNELS.WINDOW_MINIMIZE, (event) => {
    getWindowFromEvent(event)?.minimize()
  })

  ipcMain.on(IPC_CHANNELS.WINDOW_MAXIMIZE, (event) => {
    const win = getWindowFromEvent(event)
    if (!win) return
    if (win.isMaximized()) {
      win.unmaximize()
    } else {
      win.maximize()
    }
  })

  ipcMain.on(IPC_CHANNELS.WINDOW_CLOSE, (event) => {
    getWindowFromEvent(event)?.close()
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CREATE, async () => {
    try {
      windowManager.createWindow()
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CREATE_EXPERT, async () => {
    try {
      windowManager.createExpertChatWindow()
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CREATE_HELP_MANUAL, async () => {
    try {
      windowManager.createHelpManualWindow()
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CREATE_SETTINGS, async (_event, rawSection: unknown) => {
    try {
      windowManager.createSettingsWindow(isSettingsSection(rawSection) ? rawSection : 'general')
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_GET_SETTINGS_CONTEXT, async () => {
    try {
      return ok(windowManager.getSettingsContext())
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CREATE_DIAGRAM, async () => {
    try {
      const project = getProjectService().getCurrentProject()
      if (!project) {
        windowManager.createDiagramWindow({
          mode: 'standalone',
          projectRoot: '',
          projectName: '独立图表',
          documentPath: null,
          defaultDiagramPath: buildStandaloneDiagramPath()
        })
        return ok(undefined as void)
      }

      windowManager.createDiagramWindow({
        mode: 'project',
        projectRoot: project.path,
        projectName: project.name,
        documentPath: project.documentPath,
        defaultDiagramPath: buildDefaultDiagramPath(project.path)
      })
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_OPEN_DIAGRAM_FILE, async (_event, rawPath: unknown) => {
    try {
      const project = getProjectService().getCurrentProject()
      if (!project) {
        return fail('请先打开或创建一个项目')
      }

      if (typeof rawPath !== 'string' || rawPath.length === 0) {
        return fail('未提供有效的图表文件路径')
      }

      const targetPath = path.resolve(rawPath)
      const projectRoot = path.resolve(project.path)
      const relative = path.relative(projectRoot, targetPath)
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        return fail('该图表文件不在当前项目内')
      }

      if (!targetPath.toLowerCase().endsWith(DIAGRAM_SOURCE_EXTENSION)) {
        return fail('仅支持打开 .excalidraw 文件')
      }

      windowManager.createDiagramWindow({
        mode: 'project',
        projectRoot: project.path,
        projectName: project.name,
        documentPath: project.documentPath,
        defaultDiagramPath: targetPath
      })
      return ok(undefined as void)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_GET_DIAGRAM_CONTEXT, async () => {
    try {
      const context = windowManager.getDiagramContext()
      if (!context) {
        return fail('没有可用的图表窗口上下文')
      }
      return ok(context)
    } catch (err) {
      return fail(String(err))
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_IS_MAXIMIZED, (event) => {
    return getWindowFromEvent(event)?.isMaximized() ?? false
  })
}
