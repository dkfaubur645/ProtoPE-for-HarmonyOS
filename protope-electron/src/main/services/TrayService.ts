import { Menu, Tray, app, nativeImage } from 'electron'
import { APP_NAME, DIAGRAM_SOURCE_EXTENSION } from '@shared/constants'
import { windowManager } from '../windows/WindowManager'
import { getProjectService } from './ProjectService'
import { requestQuitFromMenu } from './appQuitGuard'
import { getTrayIconPath } from '../utils/appIcon'
import path from 'path'

let tray: Tray | null = null

function createTrayIcon(): Electron.NativeImage {
  const image = nativeImage.createFromPath(getTrayIconPath())
  if (process.platform === 'darwin') {
    image.setTemplateImage(true)
  }
  return image
}

function buildDiagramPath(projectRoot: string): string {
  return path.join(projectRoot, '图表', `未命名图表_${Date.now()}${DIAGRAM_SOURCE_EXTENSION}`)
}

function openMainWindow(): void {
  windowManager.showMainWindow()
}

function openExpertWindow(): void {
  windowManager.createExpertChatWindow()
}

function openSettingsWindow(): void {
  windowManager.createSettingsWindow('general')
}

function openDiagramWindow(): void {
  const project = getProjectService().getCurrentProject()
  if (!project) {
    windowManager.createDiagramWindow({
      mode: 'standalone',
      projectRoot: '',
      projectName: '独立图表',
      documentPath: null,
      defaultDiagramPath: `未命名图表_${Date.now()}${DIAGRAM_SOURCE_EXTENSION}`
    })
    return
  }

  windowManager.createDiagramWindow({
    mode: 'project',
    projectRoot: project.path,
    projectName: project.name,
    documentPath: project.documentPath,
    defaultDiagramPath: buildDiagramPath(project.path)
  })
}

function buildTrayMenu(): Menu {
  return Menu.buildFromTemplate([
    {
      label: `打开 ${APP_NAME}`,
      click: openMainWindow
    },
    {
      label: '与专家沟通',
      click: openExpertWindow
    },
    {
      label: '创建图表',
      click: openDiagramWindow
    },
    {
      label: '设置',
      click: openSettingsWindow
    },
    { type: 'separator' },
    {
      label: `退出 ${APP_NAME}`,
      click: () => void requestQuitFromMenu()
    }
  ])
}

export function initTrayService(): void {
  if (tray) return

  const icon = createTrayIcon()
  if (icon.isEmpty()) return

  tray = new Tray(icon)
  tray.setToolTip(APP_NAME)
  tray.setContextMenu(buildTrayMenu())

  tray.on('click', () => {
    openMainWindow()
  })

  tray.on('right-click', () => {
    tray?.popUpContextMenu(buildTrayMenu())
  })

  app.on('before-quit', () => {
    tray?.destroy()
    tray = null
  })
}
