import { app, BrowserWindow, dialog } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { MenuActionEvent } from '@shared/types/menu'
import {
  invokeSaveAllInRenderer,
  queryProjectSwitchState
} from './projectSwitchFlow'

const forceCloseWindows = new WeakSet<BrowserWindow>()
let appQuitAllowed = false
let quitInProgress = false
let commandQPrimedUntil = 0
let commandQResetTimer: NodeJS.Timeout | null = null

function getOpenWindows(): BrowserWindow[] {
  return BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed())
}

function getDialogWindow(win?: BrowserWindow): BrowserWindow | undefined {
  if (win && !win.isDestroyed()) return win
  return BrowserWindow.getFocusedWindow() ?? getOpenWindows()[0]
}

function sendRendererEvent(win: BrowserWindow, event: MenuActionEvent): void {
  if (win.isDestroyed()) return
  win.webContents.send(IPC_CHANNELS.MENU_ACTION, event)
}

function resetCommandQPrime(): void {
  commandQPrimedUntil = 0
  if (commandQResetTimer) {
    clearTimeout(commandQResetTimer)
    commandQResetTimer = null
  }
}

function primeCommandQ(): void {
  commandQPrimedUntil = Date.now() + 2500
  if (commandQResetTimer) clearTimeout(commandQResetTimer)
  commandQResetTimer = setTimeout(resetCommandQPrime, 2500)
}

async function showStreamingWarning(win?: BrowserWindow): Promise<void> {
  const target = getDialogWindow(win)
  const options = {
    type: 'warning' as const,
    title: '无法退出',
    message: 'AI 正在生成，请停止后再退出。',
    buttons: ['知道了']
  }

  if (target) {
    await dialog.showMessageBox(target, options)
  } else {
    await dialog.showMessageBox(options)
  }
}

async function confirmUnsavedBeforeExit(win?: BrowserWindow): Promise<'save' | 'discard' | 'cancel'> {
  const target = getDialogWindow(win)
  const options = {
    type: 'question' as const,
    title: '未保存的更改',
    message: '当前项目有未保存的更改',
    detail: '是否在退出前保存？',
    buttons: ['保存', '不保存', '取消'],
    defaultId: 0,
    cancelId: 2
  }

  const { response } = target
    ? await dialog.showMessageBox(target, options)
    : await dialog.showMessageBox(options)

  if (response === 0) return 'save'
  if (response === 1) return 'discard'
  return 'cancel'
}

async function showSaveError(error: string | undefined, win?: BrowserWindow): Promise<void> {
  if (error === '已取消') return

  const target = getDialogWindow(win)
  const options = {
    type: 'error' as const,
    title: '保存失败',
    message: '无法保存当前项目',
    detail: error ?? '请重试，或选择不保存后再退出。',
    buttons: ['知道了']
  }

  if (target) {
    await dialog.showMessageBox(target, options)
  } else {
    await dialog.showMessageBox(options)
  }
}

async function hasAnyUnsavedProject(windows: BrowserWindow[]): Promise<boolean> {
  for (const win of windows) {
    const state = await queryProjectSwitchState(win)
    if (state.hasUnsaved) return true
  }
  return false
}

async function ensureWindowCanExit(win: BrowserWindow): Promise<boolean> {
  const state = await queryProjectSwitchState(win)
  if (state.isStreaming) {
    await showStreamingWarning(win)
    return false
  }

  if (!state.hasUnsaved) return true

  const decision = await confirmUnsavedBeforeExit(win)
  if (decision === 'cancel') return false
  if (decision === 'discard') return true

  const saveResult = await invokeSaveAllInRenderer(win)
  if (saveResult.success) return true

  await showSaveError(saveResult.error, win)
  return false
}

async function ensureAllWindowsCanExit(): Promise<boolean> {
  for (const win of getOpenWindows()) {
    if (!(await ensureWindowCanExit(win))) return false
  }
  return true
}

function allowAppQuit(): void {
  appQuitAllowed = true
  resetCommandQPrime()
}

export function isAppQuitAllowed(): boolean {
  return appQuitAllowed
}

export function cleanupAppQuitGuard(): void {
  resetCommandQPrime()
}

export async function requestQuitFromMenu(): Promise<void> {
  if (quitInProgress) return
  quitInProgress = true
  try {
    if (!(await ensureAllWindowsCanExit())) return
    allowAppQuit()
    app.quit()
  } finally {
    quitInProgress = false
  }
}

export async function requestQuitFromShortcut(sourceWin?: BrowserWindow): Promise<void> {
  if (quitInProgress) return
  quitInProgress = true
  try {
    const windows = getOpenWindows()
    const hasUnsaved = await hasAnyUnsavedProject(windows)
    if (!hasUnsaved) {
      if (!(await ensureAllWindowsCanExit())) return
      allowAppQuit()
      app.quit()
      return
    }

    if (Date.now() < commandQPrimedUntil) {
      resetCommandQPrime()
      if (!(await ensureAllWindowsCanExit())) return
      allowAppQuit()
      app.quit()
      return
    }

    const target = sourceWin && !sourceWin.isDestroyed() ? sourceWin : getDialogWindow()
    if (target) {
      sendRendererEvent(target, { action: 'quit-shortcut-hint' })
    }
    primeCommandQ()
  } finally {
    quitInProgress = false
  }
}

export async function requestCloseWindow(win: BrowserWindow): Promise<void> {
  if (win.isDestroyed()) return
  if (!(await ensureWindowCanExit(win))) return

  const remainingWindows = getOpenWindows().filter((entry) => entry !== win)
  if (process.platform !== 'darwin' && remainingWindows.length === 0) {
    allowAppQuit()
  }

  forceCloseWindows.add(win)
  win.close()
}

export function attachMainWindowQuitGuard(win: BrowserWindow): void {
  win.on('close', (event) => {
    if (appQuitAllowed || forceCloseWindows.has(win)) return
    event.preventDefault()
    void requestCloseWindow(win)
  })

  if (process.platform !== 'darwin') return

  win.webContents.on('before-input-event', (event, input) => {
    const isCommandQ = input.type === 'keyDown' && input.meta && input.key.toLowerCase() === 'q'
    if (!isCommandQ) return

    event.preventDefault()
    void requestQuitFromShortcut(win)
  })
}
