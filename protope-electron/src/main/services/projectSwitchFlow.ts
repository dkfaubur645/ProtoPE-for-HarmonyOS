import type { BrowserWindow } from 'electron'
import type {
  ProjectPrepareSwitchResult,
  ProjectSaveAllResult
} from '@shared/types/project'

const DEFAULT_SWITCH_STATE: ProjectPrepareSwitchResult = {
  hasProject: false,
  hasUnsaved: false,
  isStreaming: false
}

export async function queryProjectSwitchState(
  win: BrowserWindow
): Promise<ProjectPrepareSwitchResult> {
  if (win.isDestroyed()) return DEFAULT_SWITCH_STATE

  try {
    return await win.webContents.executeJavaScript(
      'window.__protopePrepareSwitch?.() ?? ({ hasProject: false, hasUnsaved: false, isStreaming: false })',
      true
    )
  } catch {
    return DEFAULT_SWITCH_STATE
  }
}

export async function invokeSaveAllInRenderer(
  win: BrowserWindow
): Promise<ProjectSaveAllResult> {
  if (win.isDestroyed()) {
    return { success: false, error: '窗口已关闭' }
  }

  try {
    return await win.webContents.executeJavaScript(
      'window.__protopeSaveAll?.() ?? ({ success: false, error: "保存处理器未就绪" })',
      true
    )
  } catch (err) {
    return { success: false, error: String(err) }
  }
}
