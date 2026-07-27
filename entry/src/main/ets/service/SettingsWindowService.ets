import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import {
  SETTINGS_WINDOW_HEIGHT_RATIO,
  SETTINGS_WINDOW_MIN_HEIGHT,
  SETTINGS_WINDOW_MIN_WIDTH,
  SETTINGS_WINDOW_WIDTH_RATIO
} from '../common/shared/constants';
import { AppConfigNotifier } from './AppConfigNotifier';

const TAG: string = 'SettingsWindowService';
const DOMAIN: number = 0x0000;
const SUB_WINDOW_NAME: string = 'ProtoPESettingsWindow';

class SettingsWindowSize {
  width: number = SETTINGS_WINDOW_MIN_WIDTH;
  height: number = SETTINGS_WINDOW_MIN_HEIGHT;
  posX: number = 0;
  posY: number = 0;
}

/** 独立设置子窗口（2in1 可拖拽缩放 + 系统最小化/最大化/关闭） */
export class SettingsWindowService {
  private static windowStage: window.WindowStage | null = null;
  private static subWindow: window.Window | null = null;
  private static isOpening: boolean = false;

  static bindWindowStage(windowStage: window.WindowStage): void {
    SettingsWindowService.windowStage = windowStage;
  }

  static isOpen(): boolean {
    return SettingsWindowService.subWindow !== null;
  }

  private static async resolveWindowSize(): Promise<SettingsWindowSize> {
    const result = new SettingsWindowSize();
    const stage = SettingsWindowService.windowStage;
    if (stage === null) {
      return result;
    }
    try {
      const mainWindow = await stage.getMainWindow();
      const rect = mainWindow.getWindowProperties().windowRect;
      result.width = Math.max(SETTINGS_WINDOW_MIN_WIDTH, Math.round(rect.width * SETTINGS_WINDOW_WIDTH_RATIO));
      result.height = Math.max(SETTINGS_WINDOW_MIN_HEIGHT, Math.round(rect.height * SETTINGS_WINDOW_HEIGHT_RATIO));
      result.posX = rect.left + Math.round((rect.width - result.width) / 2);
      result.posY = rect.top + Math.round((rect.height - result.height) / 2);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'resolveWindowSize failed: %{public}d', err.code);
    }
    return result;
  }

  private static async applyWindowLayout(targetWindow: window.Window): Promise<void> {
    const size = await SettingsWindowService.resolveWindowSize();
    await targetWindow.resize(size.width, size.height);
    await targetWindow.moveWindowTo(size.posX, size.posY);
  }

  static async open(): Promise<boolean> {
    if (SettingsWindowService.subWindow !== null) {
      try {
        await SettingsWindowService.applyWindowLayout(SettingsWindowService.subWindow);
        await SettingsWindowService.subWindow.showWindow();
        return true;
      } catch (error) {
        const err = error as BusinessError;
        hilog.warn(DOMAIN, TAG, 'show existing sub window failed: %{public}d', err.code);
      }
    }
    if (SettingsWindowService.isOpening) {
      return false;
    }
    const stage = SettingsWindowService.windowStage;
    if (stage === null) {
      return false;
    }
    SettingsWindowService.isOpening = true;
    try {
      const subWindow = await stage.createSubWindow(SUB_WINDOW_NAME);
      await subWindow.setUIContent('pages/SettingsWindow');
      await SettingsWindowService.applyWindowLayout(subWindow);
      try {
        subWindow.setWindowDecorVisible(true);
        subWindow.setWindowTitleButtonVisible(true, true, true);
        subWindow.setWindowTitle('ProtoPE 设置');
      } catch (error) {
        const err = error as BusinessError;
        hilog.warn(DOMAIN, TAG, 'sub window decor setup failed: %{public}d', err.code);
      }
      subWindow.on('windowEvent', (event: window.WindowEventType) => {
        if (event === window.WindowEventType.WINDOW_DESTROYED) {
          SettingsWindowService.subWindow = null;
          AppConfigNotifier.notifyChanged();
        }
      });
      await subWindow.showWindow();
      SettingsWindowService.subWindow = subWindow;
      return true;
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'open settings sub window failed: %{public}d', err.code);
      SettingsWindowService.subWindow = null;
      return false;
    } finally {
      SettingsWindowService.isOpening = false;
    }
  }

  static async close(): Promise<void> {
    const subWindow = SettingsWindowService.subWindow;
    if (subWindow === null) {
      return;
    }
    try {
      await subWindow.destroyWindow();
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'destroy settings sub window failed: %{public}d', err.code);
    } finally {
      SettingsWindowService.subWindow = null;
    }
  }
}
