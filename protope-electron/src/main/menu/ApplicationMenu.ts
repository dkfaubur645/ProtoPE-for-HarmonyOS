import {
  app,
  Menu,
  BrowserWindow,
  dialog,
  type MenuItemConstructorOptions
} from 'electron'
import { join } from 'path'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { APP_NAME, APP_VERSION, DIAGRAM_SOURCE_EXTENSION } from '@shared/constants'
import type { MenuActionEvent } from '@shared/types/menu'
import type { ProjectMeta } from '@shared/types/project'
import { getProjectService } from '../services/ProjectService'
import { runProtopeOpenDialog } from '../services/protopeOpenFlow'
import { windowManager } from '../windows/WindowManager'
import { getOrCreateTargetWindow } from '../windows/windowTarget'
import { fileService } from '../services/FileService'
import { startPreviewServerForProject } from '../services/PreviewServerService'
import { getRuntimeShortcut } from '../shortcuts/shortcutConfig'
import {
  invokeSaveAllInRenderer,
  queryProjectSwitchState
} from '../services/projectSwitchFlow'
import { requestQuitFromMenu } from '../services/appQuitGuard'

function getFocusedWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow()
}

export function sendMenuActionToRenderer(event: MenuActionEvent, target?: BrowserWindow): void {
  const win = target ?? getOrCreateTargetWindow()
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.MENU_ACTION, event)
  }
}

/**
 * Wait until the renderer of `win` has finished its initial load so that
 * IPC events sent via `webContents.send` will actually reach React listeners.
 * Newly-created windows return from `windowManager.createWindow()` synchronously
 * while `loadURL` is still in flight; without this guard the very first
 * `menu:action` event after creating a window is silently dropped.
 */
async function waitForRendererReady(win: BrowserWindow, timeoutMs = 5000): Promise<void> {
  if (win.isDestroyed()) return
  const wc = win.webContents
  if (!wc.isLoading()) return

  await new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      wc.removeListener('did-finish-load', finish)
      wc.removeListener('did-fail-load', finish)
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, timeoutMs)
    wc.once('did-finish-load', finish)
    wc.once('did-fail-load', finish)
  })
}

export async function notifyProjectOpened(meta: ProjectMeta, target?: BrowserWindow): Promise<void> {
  await refreshApplicationMenu()
  if (target) await waitForRendererReady(target)
  sendMenuActionToRenderer(
    {
      action: 'project-opened',
      path: meta.path,
      name: meta.name,
      exportMode: meta.exportMode,
      documentPath: meta.documentPath
    },
    target
  )
}

export async function notifyTemplateAdded(name: string, target?: BrowserWindow): Promise<void> {
  if (target) await waitForRendererReady(target)
  sendMenuActionToRenderer({ action: 'template-added', name }, target)
}

async function confirmUnsavedChanges(sourceWin: BrowserWindow): Promise<'save' | 'discard' | 'cancel'> {
  const { response } = await dialog.showMessageBox(sourceWin, {
    type: 'question',
    buttons: ['保存', '不保存', '取消'],
    defaultId: 0,
    cancelId: 2,
    title: '未保存的更改',
    message: '当前项目有未保存的更改',
    detail: '是否在打开新项目前保存？'
  })

  if (response === 0) return 'save'
  if (response === 1) return 'discard'
  return 'cancel'
}

async function ensureCanCloseWindowForProjectSwitch(sourceWin: BrowserWindow): Promise<boolean> {
  const switchState = await queryProjectSwitchState(sourceWin)

  if (switchState.isStreaming) {
    if (!sourceWin.isDestroyed()) {
      await dialog.showMessageBox(sourceWin, {
        type: 'warning',
        title: '无法切换项目',
        message: 'AI 正在生成，请稍候或停止后再打开。'
      })
    }
    return false
  }

  if (!switchState.hasUnsaved) return true

  const decision = await confirmUnsavedChanges(sourceWin)
  if (decision === 'cancel') return false

  if (decision === 'save') {
    const saveResult = await invokeSaveAllInRenderer(sourceWin)
    if (!saveResult.success) {
      if (!sourceWin.isDestroyed()) {
        await dialog.showMessageBox(sourceWin, {
          type: 'error',
          title: '保存失败',
          message: '无法保存当前项目',
          detail: saveResult.error ?? '请重试或选择不保存后再打开。'
        })
      }
      return false
    }
  }

  return true
}

async function openProjectInFreshWindow(
  sourceWin: BrowserWindow,
  documentPath?: string
): Promise<void> {
  const switchState = await queryProjectSwitchState(sourceWin)
  const replaceSourceWindow = !switchState.hasProject

  if (replaceSourceWindow && !(await ensureCanCloseWindowForProjectSwitch(sourceWin))) return

  const result = await runProtopeOpenDialog(sourceWin, documentPath)

  if (result.success && result.data) {
    const newWin = windowManager.createWindow()
    await notifyProjectOpened(result.data.meta, newWin)
    if (replaceSourceWindow && !sourceWin.isDestroyed()) {
      sourceWin.close()
    }
    return
  }

  if (result.error && result.error !== '已取消') {
    const options = {
      type: 'error' as const,
      title: '无法打开项目',
      message: '打开失败',
      detail: result.error
    }
    if (!sourceWin.isDestroyed()) {
      await dialog.showMessageBox(sourceWin, options)
    } else {
      await dialog.showMessageBox(options)
    }
  }
}

async function createProjectInFreshWindow(sourceWin: BrowserWindow): Promise<void> {
  const switchState = await queryProjectSwitchState(sourceWin)
  const replaceSourceWindow = !switchState.hasProject

  if (replaceSourceWindow && !(await ensureCanCloseWindowForProjectSwitch(sourceWin))) return

  const meta = await getProjectService().createUntitledProject()
  getProjectService().setCurrentProject(meta)
  await startPreviewServerForProject(meta.path)

  const newWin = windowManager.createWindow()
  await notifyProjectOpened(meta, newWin)
  if (replaceSourceWindow && !sourceWin.isDestroyed()) {
    sourceWin.close()
  }
}

async function handleNewProject(): Promise<void> {
  const win = getOrCreateTargetWindow()
  await createProjectInFreshWindow(win)
}

async function handleOpenProject(): Promise<void> {
  const win = getOrCreateTargetWindow()
  await openProjectInFreshWindow(win)
}

async function handleOpenRecent(documentPath: string): Promise<void> {
  const win = getOrCreateTargetWindow()

  if (!(await fileService.exists(documentPath))) {
    if (!win.isDestroyed()) {
      await dialog.showMessageBox(win, {
        type: 'warning',
        title: '无法打开项目',
        message: '项目文件不存在或已被移动。',
        detail: documentPath
      })
    } else {
      await dialog.showMessageBox({
        type: 'warning',
        title: '无法打开项目',
        message: '项目文件不存在或已被移动。',
        detail: documentPath
      })
    }
    await refreshApplicationMenu()
    return
  }

  await openProjectInFreshWindow(win, documentPath)
}

async function handleNewWindow(): Promise<void> {
  const win = windowManager.createWindow()
  win.focus()
}

function showAbout(): void {
  const win = getFocusedWindow()
  const options = {
    type: 'info' as const,
    title: `关于 ${APP_NAME}`,
    message: APP_NAME,
    detail: `版本 ${APP_VERSION}\n\n基于人工智能实现LLMtoProto工具，它可以实现你的任何想法，从输入框开始你的天才想法吧。`
  }
  if (win) {
    void dialog.showMessageBox(win, options)
  } else {
    void dialog.showMessageBox(options)
  }
}

function buildRecentSubmenu(recent: ProjectMeta[]): MenuItemConstructorOptions[] {
  if (recent.length === 0) {
    return [{ label: '无最近项目', enabled: false }]
  }

  return recent.map((project) => ({
    label: project.name,
    sublabel: project.documentPath ?? project.path,
    click: () => void handleOpenRecent(project.documentPath ?? project.path)
  }))
}

export async function buildApplicationMenuTemplate(): Promise<MenuItemConstructorOptions[]> {
  const isMac = process.platform === 'darwin'
  const recent = await getProjectService().getRecentProjects()

  const fileSubmenu: MenuItemConstructorOptions[] = [
    {
      label: '新建项目',
      accelerator: 'CmdOrCtrl+N',
      click: () => void handleNewProject()
    },
    {
      label: '新建窗口',
      accelerator: 'CmdOrCtrl+Shift+N',
      click: () => void handleNewWindow()
    },
    {
      label: '打开项目…',
      accelerator: 'CmdOrCtrl+O',
      click: () => void handleOpenProject()
    },
    {
      label: '最近打开的项目',
      submenu: buildRecentSubmenu(recent)
    },
    { type: 'separator' },
    {
      label: '创建图表',
      click: () => {
        const project = getProjectService().getCurrentProject()
        if (!project) {
          dialog.showMessageBox({
            type: 'info',
            title: '无法创建图表',
            message: '请先打开或创建一个项目',
            buttons: ['知道了']
          })
          return
        }
        void windowManager.createDiagramWindow({
          mode: 'project',
          projectRoot: project.path,
          projectName: project.name,
          documentPath: project.documentPath,
          defaultDiagramPath: join(project.path, '图表', `未命名图表_${Date.now()}${DIAGRAM_SOURCE_EXTENSION}`)
        })
      }
    },
    {
      label: '与专家沟通',
      click: () => {
        windowManager.createExpertChatWindow()
      }
    },
    { type: 'separator' },
    {
      label: '保存',
      accelerator: 'CmdOrCtrl+S',
      click: () => sendMenuActionToRenderer({ action: 'save' })
    },
    {
      label: '全部保存',
      accelerator: 'CmdOrCtrl+Shift+S',
      click: () => sendMenuActionToRenderer({ action: 'save-all' })
    },
    { type: 'separator' },
    {
      label: '导出…',
      accelerator: 'CmdOrCtrl+Shift+E',
      click: () => sendMenuActionToRenderer({ action: 'export' })
    }
  ]

  if (!isMac) {
    fileSubmenu.push(
      { type: 'separator' },
      {
        label: '退出',
        click: () => void requestQuitFromMenu()
      }
    )
  } else {
    fileSubmenu.push(
      { type: 'separator' },
      { label: '关闭窗口', role: 'close', accelerator: 'CmdOrCtrl+W' }
    )
  }

  const editSubmenu: MenuItemConstructorOptions[] = [
    { label: '撤销', role: 'undo' },
    { label: '重做', role: 'redo' },
    { type: 'separator' },
    { label: '剪切', role: 'cut' },
    { label: '复制', role: 'copy' },
    { label: '粘贴', role: 'paste' },
    { label: '删除', role: 'delete' },
    { type: 'separator' },
    { label: '全选', role: 'selectAll' }
  ]

  const viewSubmenu: MenuItemConstructorOptions[] = [
    {
      label: '切换侧边栏',
      accelerator: getRuntimeShortcut('toggle-sidebar'),
      click: () => sendMenuActionToRenderer({ action: 'toggle-sidebar' })
    },
    {
      label: '切换 AI 对话',
      accelerator: getRuntimeShortcut('toggle-chat'),
      click: () => sendMenuActionToRenderer({ action: 'toggle-chat' })
    },
    {
      label: '切换编辑器',
      accelerator: 'CmdOrCtrl+E',
      click: () => sendMenuActionToRenderer({ action: 'toggle-editor' })
    },
    { type: 'separator' },
    {
      label: '刷新预览',
      accelerator: 'CmdOrCtrl+R',
      click: () => sendMenuActionToRenderer({ action: 'refresh-preview' })
    },
    { type: 'separator' },
    { label: '实际大小', role: 'resetZoom' },
    { label: '放大', role: 'zoomIn' },
    { label: '缩小', role: 'zoomOut' },
    { type: 'separator' },
    {
      label: '切换开发者工具',
      accelerator: isMac ? 'Alt+Command+I' : 'Ctrl+Shift+I',
      click: () => getFocusedWindow()?.webContents.toggleDevTools()
    }
  ]

  const windowSubmenu: MenuItemConstructorOptions[] = [
    { label: '最小化', role: 'minimize' },
    { label: '缩放', role: 'zoom' },
    ...(isMac
      ? [{ type: 'separator' as const }, { label: '前置全部窗口', role: 'front' as const }]
      : [])
  ]

  const helpSubmenu: MenuItemConstructorOptions[] = [
    {
      label: '帮助手册',
      click: () => {
        windowManager.createHelpManualWindow()
      }
    },
    {
      label: `了解 ${APP_NAME}`,
      click: showAbout
    },
    ...(!isMac
      ? [
          {
            label: '设置',
            accelerator: getRuntimeShortcut('open-settings'),
            click: () => sendMenuActionToRenderer({ action: 'open-settings', section: 'general' })
          }
        ]
      : [])
  ]

  const template: MenuItemConstructorOptions[] = []

  if (isMac) {
    template.push({
      label: APP_NAME,
      submenu: [
        { label: `关于 ${APP_NAME}`, click: showAbout },
        { type: 'separator' },
        {
          label: '偏好设置…',
          accelerator: getRuntimeShortcut('open-settings'),
          click: () => sendMenuActionToRenderer({ action: 'open-settings', section: 'general' })
        },
        { type: 'separator' },
        { label: '服务', role: 'services' },
        { type: 'separator' },
        { label: `隐藏 ${APP_NAME}`, role: 'hide' },
        { label: '隐藏其他', role: 'hideOthers' },
        { label: '显示全部', role: 'unhide' },
        { type: 'separator' },
        {
          label: `退出 ${APP_NAME}`,
          accelerator: 'Command+Q',
          click: () => void requestQuitFromMenu()
        }
      ]
    })
  }

  template.push(
    { label: '文件', submenu: fileSubmenu },
    { label: '编辑', submenu: editSubmenu },
    { label: '视图', submenu: viewSubmenu },
    { label: '窗口', submenu: windowSubmenu },
    { label: '帮助', submenu: helpSubmenu, role: isMac ? 'help' : undefined }
  )

  return template
}

export async function setupApplicationMenu(): Promise<void> {
  const template = await buildApplicationMenuTemplate()
  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

export async function refreshApplicationMenu(): Promise<void> {
  await setupApplicationMenu()
}
