import { app, BrowserWindow, nativeImage } from 'electron'
import { APP_NAME } from '@shared/constants'
import { registerAllHandlers } from './ipc/register'
import { windowManager } from './windows/WindowManager'
import { fileWatcherService } from './services/FileWatcher'
import { initProjectService } from './services/ProjectService'
import { initExpertChatService } from './services/ExpertChatService'
import { initUserPreferencesService } from './services/UserPreferencesService'
import { initTemplateLibraryService } from './services/TemplateLibraryService'
import { stopPreviewServer } from './services/PreviewServerService'
import {
  cleanupAppQuitGuard,
  isAppQuitAllowed,
  requestQuitFromMenu
} from './services/appQuitGuard'
import {
  collectInitialFileOpenArgs,
  flushQueuedFileOpens,
  hasQueuedFileOpens,
  initFileOpenService,
  queueFileOpen
} from './services/FileOpenService'
import { setupApplicationMenu } from './menu/ApplicationMenu'
import { initTrayService } from './services/TrayService'
import { getAppIconPath } from './utils/appIcon'
import {
  configureUserDataPath,
  migrateLegacyUserDataIfNeeded
} from './utils/userDataPath'

app.setName(APP_NAME)
configureUserDataPath()
const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  collectInitialFileOpenArgs(process.argv)
}

app.on('second-instance', (_event, argv) => {
  collectInitialFileOpenArgs(argv)
  const focusedWindow = BrowserWindow.getAllWindows()[0]
  if (focusedWindow) {
    if (focusedWindow.isMinimized()) focusedWindow.restore()
    focusedWindow.focus()
  }
})

app.on('open-file', (event, filePath) => {
  event.preventDefault()
  queueFileOpen(filePath)
})

function applyAppIcon(): void {
  const icon = nativeImage.createFromPath(getAppIconPath())
  if (icon.isEmpty()) return

  if (process.platform === 'darwin') {
    app.dock?.setIcon(icon)
  }
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.protope.app')
  applyAppIcon()
  const userDataPath = app.getPath('userData')
  await migrateLegacyUserDataIfNeeded(userDataPath)
  initProjectService(userDataPath)
  initExpertChatService(userDataPath)
  initUserPreferencesService(userDataPath)
  initTemplateLibraryService(userDataPath)
  initFileOpenService(userDataPath)
  registerAllHandlers()
  initTrayService()
  await setupApplicationMenu()
  if (hasQueuedFileOpens()) {
    await flushQueuedFileOpens()
  } else {
    windowManager.createWindow()
    await flushQueuedFileOpens()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager.createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !isAppQuitAllowed()) {
    void requestQuitFromMenu()
  }
})

app.on('before-quit', (event) => {
  if (!isAppQuitAllowed()) {
    event.preventDefault()
    void requestQuitFromMenu()
    return
  }

  cleanupAppQuitGuard()
  fileWatcherService.stop()
  void stopPreviewServer()
})
