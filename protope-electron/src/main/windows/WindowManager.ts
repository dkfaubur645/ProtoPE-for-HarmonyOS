import { BrowserWindow, shell, nativeImage, type BrowserWindowConstructorOptions } from 'electron'
import { join } from 'path'
import { DEFAULT_WINDOW, EXPERT_WINDOW, HELP_MANUAL_WINDOW, DIAGRAM_WINDOW, SETTINGS_WINDOW } from '@shared/constants'
import type { SettingsSection, SettingsWindowContext } from '@shared/types/settings'
import { attachWindowStateListeners } from '../ipc/handlers/window.handler'
import { getAppIconPath } from '../utils/appIcon'
import { blockWebContentsReload } from '../utils/blockReload'
import { attachMainWindowQuitGuard } from '../services/appQuitGuard'
import type { DiagramWindowContext } from '@shared/types/diagram'

const WINDOWS_TITLEBAR_OVERLAY_HEIGHT = 40

function getWindowChromeOptions(): Pick<BrowserWindowConstructorOptions, 'frame' | 'titleBarStyle' | 'titleBarOverlay'> {
  if (process.platform === 'win32') {
    return {
      frame: false,
      titleBarStyle: 'hidden',
      titleBarOverlay: {
        color: '#ffffff',
        symbolColor: '#111827',
        height: WINDOWS_TITLEBAR_OVERLAY_HEIGHT
      }
    }
  }

  return {
    frame: false,
    titleBarStyle: 'hiddenInset'
  }
}

export class WindowManager {
  private windows: Set<BrowserWindow> = new Set()
  private mainWindow: BrowserWindow | null = null
  private expertWindow: BrowserWindow | null = null
  private helpManualWindow: BrowserWindow | null = null
  private settingsWindow: BrowserWindow | null = null
  private settingsContext: SettingsWindowContext = { section: 'general' }
  private diagramWindow: BrowserWindow | null = null
  private diagramContext: DiagramWindowContext | null = null

  createWindow(): BrowserWindow {
    const appIcon = nativeImage.createFromPath(getAppIconPath())

    const win = new BrowserWindow({
      width: DEFAULT_WINDOW.width,
      height: DEFAULT_WINDOW.height,
      minWidth: DEFAULT_WINDOW.minWidth,
      minHeight: DEFAULT_WINDOW.minHeight,
      show: false,
      ...getWindowChromeOptions(),
      transparent: false,
      backgroundColor: '#ffffff',
      ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    attachWindowStateListeners(win)
    attachMainWindowQuitGuard(win)
    blockWebContentsReload(win.webContents)

    win.on('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.windows.delete(win)
      if (this.mainWindow === win) {
        this.mainWindow = null
      }
    })

    win.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    this.mainWindow = win
    this.windows.add(win)
    this.loadWindow(win)
    return win
  }

  showMainWindow(): BrowserWindow {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      if (this.mainWindow.isMinimized()) {
        this.mainWindow.restore()
      }
      this.mainWindow.show()
      this.mainWindow.focus()
      return this.mainWindow
    }

    return this.createWindow()
  }

  createExpertChatWindow(): BrowserWindow {
    if (this.expertWindow && !this.expertWindow.isDestroyed()) {
      if (this.expertWindow.isMinimized()) {
        this.expertWindow.restore()
      }
      this.expertWindow.show()
      this.expertWindow.focus()
      return this.expertWindow
    }

    const appIcon = nativeImage.createFromPath(getAppIconPath())

    const win = new BrowserWindow({
      width: EXPERT_WINDOW.width,
      height: EXPERT_WINDOW.height,
      minWidth: EXPERT_WINDOW.minWidth,
      minHeight: EXPERT_WINDOW.minHeight,
      show: false,
      ...getWindowChromeOptions(),
      transparent: false,
      backgroundColor: '#ffffff',
      ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    attachWindowStateListeners(win)
    blockWebContentsReload(win.webContents)

    win.on('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.windows.delete(win)
      if (this.expertWindow === win) {
        this.expertWindow = null
      }
    })

    win.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    this.expertWindow = win
    this.windows.add(win)
    this.loadExpertWindow(win)
    return win
  }

  createSettingsWindow(section: SettingsSection = 'general'): BrowserWindow {
    this.settingsContext = { section }

    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      if (this.settingsWindow.isMinimized()) {
        this.settingsWindow.restore()
      }
      this.settingsWindow.show()
      this.settingsWindow.focus()
      this.loadSettingsWindow(this.settingsWindow)
      return this.settingsWindow
    }

    const appIcon = nativeImage.createFromPath(getAppIconPath())

    const win = new BrowserWindow({
      width: SETTINGS_WINDOW.width,
      height: SETTINGS_WINDOW.height,
      minWidth: SETTINGS_WINDOW.minWidth,
      minHeight: SETTINGS_WINDOW.minHeight,
      show: false,
      ...getWindowChromeOptions(),
      transparent: false,
      backgroundColor: '#ffffff',
      ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    attachWindowStateListeners(win)
    blockWebContentsReload(win.webContents)

    win.on('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.windows.delete(win)
      if (this.settingsWindow === win) {
        this.settingsWindow = null
      }
    })

    win.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    this.settingsWindow = win
    this.windows.add(win)
    this.loadSettingsWindow(win)
    return win
  }

  getSettingsContext(): SettingsWindowContext {
    return this.settingsContext
  }

  createHelpManualWindow(): BrowserWindow {
    if (this.helpManualWindow && !this.helpManualWindow.isDestroyed()) {
      if (this.helpManualWindow.isMinimized()) {
        this.helpManualWindow.restore()
      }
      this.helpManualWindow.show()
      this.helpManualWindow.focus()
      return this.helpManualWindow
    }

    const appIcon = nativeImage.createFromPath(getAppIconPath())

    const win = new BrowserWindow({
      width: HELP_MANUAL_WINDOW.width,
      height: HELP_MANUAL_WINDOW.height,
      minWidth: HELP_MANUAL_WINDOW.minWidth,
      minHeight: HELP_MANUAL_WINDOW.minHeight,
      show: false,
      ...getWindowChromeOptions(),
      transparent: false,
      backgroundColor: '#ffffff',
      ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    attachWindowStateListeners(win)
    blockWebContentsReload(win.webContents)

    win.on('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.windows.delete(win)
      if (this.helpManualWindow === win) {
        this.helpManualWindow = null
      }
    })

    win.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    this.helpManualWindow = win
    this.windows.add(win)
    this.loadHelpManualWindow(win)
    return win
  }

  createDiagramWindow(context: DiagramWindowContext): BrowserWindow {
    const previousContext = this.diagramContext
    this.diagramContext = context

    if (this.diagramWindow && !this.diagramWindow.isDestroyed()) {
      if (this.diagramWindow.isMinimized()) {
        this.diagramWindow.restore()
      }
      this.diagramWindow.show()
      this.diagramWindow.focus()
      const targetChanged =
        !previousContext ||
        previousContext.defaultDiagramPath !== context.defaultDiagramPath ||
        previousContext.projectRoot !== context.projectRoot
      if (targetChanged) {
        this.loadDiagramWindow(this.diagramWindow)
      }
      return this.diagramWindow
    }

    const appIcon = nativeImage.createFromPath(getAppIconPath())

    const win = new BrowserWindow({
      width: DIAGRAM_WINDOW.width,
      height: DIAGRAM_WINDOW.height,
      minWidth: DIAGRAM_WINDOW.minWidth,
      minHeight: DIAGRAM_WINDOW.minHeight,
      show: false,
      ...getWindowChromeOptions(),
      transparent: false,
      backgroundColor: '#ffffff',
      ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    attachWindowStateListeners(win)
    blockWebContentsReload(win.webContents)

    win.on('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.windows.delete(win)
      if (this.diagramWindow === win) {
        this.diagramWindow = null
      }
    })

    win.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    this.diagramWindow = win
    this.windows.add(win)
    this.loadDiagramWindow(win)
    return win
  }

  getDiagramContext(): DiagramWindowContext | null {
    return this.diagramContext
  }

  private loadSettingsWindow(win: BrowserWindow): void {
    if (process.env['ELECTRON_RENDERER_URL']) {
      void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#settings`)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'settings' })
    }
  }

  private loadHelpManualWindow(win: BrowserWindow): void {
    if (process.env['ELECTRON_RENDERER_URL']) {
      void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#help-manual`)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'help-manual' })
    }
  }

  private loadExpertWindow(win: BrowserWindow): void {
    if (process.env['ELECTRON_RENDERER_URL']) {
      void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#expert`)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'expert' })
    }
  }

  private loadDiagramWindow(win: BrowserWindow): void {
    if (process.env['ELECTRON_RENDERER_URL']) {
      void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#diagram`)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'diagram' })
    }
  }

  private loadWindow(win: BrowserWindow): void {
    if (process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'))
    }
  }

  getAllWindows(): BrowserWindow[] {
    return Array.from(this.windows)
  }
}

export const windowManager = new WindowManager()
