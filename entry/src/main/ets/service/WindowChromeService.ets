import { ConfigurationConstant } from '@kit.AbilityKit';
import { deviceInfo } from '@kit.BasicServicesKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { PAGE_BACKGROUND_COLOR, PRIMARY_TEXT_COLOR } from '../common/shared/constants';
import { WorkspaceExitGuardService } from './WorkspaceExitGuardService';

const TAG: string = 'WindowChromeService';
const DOMAIN: number = 0x0000;
/** 三键区域宽度未就绪时的保守占位（vp） */
const DEFAULT_TITLE_BUTTON_RESERVE_VP: number = 132;

/**
 * 2in1 窗口装饰：隐藏系统标题栏文字区，保留系统绘制三键；
 * 应用导航栏通过 TitleButtonRect 避让右侧三键区域。
 */
export class WindowChromeService {
  private static mainWindow: window.Window | null = null;
  private static customChromeEnabled: boolean = false;
  private static windowStatus: window.WindowStatusType = window.WindowStatusType.UNDEFINED;
  private static titleButtonReserveWidth: number = 0;
  private static chromeListeners: Array<() => void> = [];
  private static titleButtonRectListeners: Array<() => void> = [];
  private static didMaximizeForWorkspace: boolean = false;

  /** 仅 2in1 PC 形态启用；平板/手机保持系统标题栏 */
  static isDesktopWindowDevice(): boolean {
    return deviceInfo.deviceType === '2in1';
  }

  /** 是否已启用「隐藏 decor + 系统三键」模式 */
  static isCustomChromeEnabled(): boolean {
    return WindowChromeService.customChromeEnabled;
  }

  static isMaximized(): boolean {
    return WindowChromeService.windowStatus === window.WindowStatusType.MAXIMIZE ||
      WindowChromeService.windowStatus === window.WindowStatusType.FULL_SCREEN;
  }

  /** 导航栏右侧应为系统三键预留的宽度（vp）；非 2in1 自定义模式时为 0 */
  static getTitleButtonReserveWidth(): number {
    return WindowChromeService.titleButtonReserveWidth;
  }

  static onChromeStateChanged(listener: () => void): void {
    WindowChromeService.chromeListeners.push(listener);
  }

  static onTitleButtonRectChanged(listener: () => void): void {
    WindowChromeService.titleButtonRectListeners.push(listener);
  }

  static clearChromeStateListeners(): void {
    WindowChromeService.chromeListeners = [];
    WindowChromeService.titleButtonRectListeners = [];
  }

  private static notifyChromeStateChanged(): void {
    for (let i = 0; i < WindowChromeService.chromeListeners.length; i++) {
      WindowChromeService.chromeListeners[i]();
    }
  }

  private static notifyTitleButtonRectChanged(): void {
    for (let i = 0; i < WindowChromeService.titleButtonRectListeners.length; i++) {
      WindowChromeService.titleButtonRectListeners[i]();
    }
  }

  static bindMainWindow(mainWindow: window.Window): void {
    WindowChromeService.mainWindow = mainWindow;
    try {
      WindowChromeService.windowStatus = mainWindow.getWindowStatus();
    } catch (_error) {
      WindowChromeService.windowStatus = window.WindowStatusType.UNDEFINED;
    }
    try {
      mainWindow.on('windowStatusChange', (status: window.WindowStatusType) => {
        WindowChromeService.windowStatus = status;
        WindowChromeService.notifyChromeStateChanged();
      });
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'windowStatusChange subscribe failed: %{public}d', err.code);
    }
    WindowChromeService.subscribeTitleButtonRect(mainWindow);
    WindowChromeService.subscribeWindowWillClose(mainWindow);
  }

  private static subscribeWindowWillClose(mainWindow: window.Window): void {
    try {
      mainWindow.on('windowWillClose', (): Promise<boolean> => {
        return WorkspaceExitGuardService.confirmExitIfNeeded().then((canExit: boolean) => {
          if (canExit) {
            WindowChromeService.restoreMainWindowAfterWorkspace().catch((error: BusinessError) => {
              hilog.warn(DOMAIN, TAG, 'restore on close failed: %{public}d', error.code);
            });
          }
          return !canExit;
        });
      });
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'windowWillClose subscribe failed: %{public}d', err.code);
    }
  }

  /** 隐藏系统标题栏，保留系统三键；失败时回退为完整系统装饰 */
  static setupCustomChrome(): void {
    WindowChromeService.customChromeEnabled = false;
    WindowChromeService.titleButtonReserveWidth = 0;
    if (!WindowChromeService.isDesktopWindowDevice()) {
      WindowChromeService.applyWindowColorsOnly();
      WindowChromeService.notifyChromeStateChanged();
      WindowChromeService.notifyTitleButtonRectChanged();
      return;
    }
    const mainWindow = WindowChromeService.mainWindow;
    if (mainWindow === null) {
      return;
    }
    try {
      mainWindow.setWindowBackgroundColor(PAGE_BACKGROUND_COLOR);
      mainWindow.setWindowDecorVisible(false);
      mainWindow.setWindowTitleButtonVisible(true, true, true);
      WindowChromeService.applyDecorButtonStyle(mainWindow);
      WindowChromeService.applySystemBarColors(mainWindow);
      WindowChromeService.customChromeEnabled = true;
      WindowChromeService.refreshTitleButtonReserve(mainWindow);
      hilog.info(DOMAIN, TAG, 'custom window chrome enabled (system title buttons)');
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'setupCustomChrome failed, fallback system decor: %{public}d', err.code);
      WindowChromeService.restoreSystemDecor(mainWindow);
      WindowChromeService.customChromeEnabled = false;
      WindowChromeService.titleButtonReserveWidth = 0;
    }
    WindowChromeService.notifyChromeStateChanged();
    WindowChromeService.notifyTitleButtonRectChanged();
  }

  private static applyDecorButtonStyle(mainWindow: window.Window): void {
    try {
      const decorStyle: window.DecorButtonStyle = {
        colorMode: ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT,
        buttonBackgroundSize: 28,
        spacingBetweenButtons: 12,
        closeButtonRightMargin: 12
      };
      mainWindow.setDecorButtonStyle(decorStyle);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'setDecorButtonStyle failed: %{public}d', err.code);
    }
  }

  private static subscribeTitleButtonRect(mainWindow: window.Window): void {
    try {
      mainWindow.on('windowTitleButtonRectChange', (rect: window.TitleButtonRect) => {
        WindowChromeService.applyTitleButtonRect(rect);
      });
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'windowTitleButtonRectChange subscribe failed: %{public}d', err.code);
    }
  }

  private static refreshTitleButtonReserve(mainWindow: window.Window): void {
    try {
      const rect = mainWindow.getTitleButtonRect();
      WindowChromeService.applyTitleButtonRect(rect);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'getTitleButtonRect failed: %{public}d', err.code);
      WindowChromeService.titleButtonReserveWidth = DEFAULT_TITLE_BUTTON_RESERVE_VP;
      WindowChromeService.notifyTitleButtonRectChanged();
    }
  }

  private static applyTitleButtonRect(rect: window.TitleButtonRect): void {
    if (!WindowChromeService.customChromeEnabled) {
      WindowChromeService.titleButtonReserveWidth = 0;
    } else {
      const reserve = rect.width + rect.right;
      WindowChromeService.titleButtonReserveWidth =
        reserve > 0 ? reserve : DEFAULT_TITLE_BUTTON_RESERVE_VP;
    }
    WindowChromeService.notifyTitleButtonRectChanged();
  }

  private static applyWindowColorsOnly(): void {
    const mainWindow = WindowChromeService.mainWindow;
    if (mainWindow === null) {
      return;
    }
    try {
      mainWindow.setWindowBackgroundColor(PAGE_BACKGROUND_COLOR);
      WindowChromeService.applySystemBarColors(mainWindow);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'applyWindowColorsOnly failed: %{public}d', err.code);
    }
  }

  private static restoreSystemDecor(mainWindow: window.Window): void {
    try {
      mainWindow.setWindowDecorVisible(true);
      mainWindow.setWindowTitleButtonVisible(true, true, true);
      WindowChromeService.applyWindowColorsOnly();
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'restoreSystemDecor failed: %{public}d', err.code);
    }
  }

  private static applySystemBarColors(mainWindow: window.Window): void {
    const barProps: window.SystemBarProperties = {
      statusBarColor: PAGE_BACKGROUND_COLOR,
      statusBarContentColor: PRIMARY_TEXT_COLOR,
      navigationBarColor: PAGE_BACKGROUND_COLOR,
      navigationBarContentColor: PRIMARY_TEXT_COLOR
    };
    mainWindow.setWindowSystemBarProperties(barProps).catch((error: BusinessError) => {
      hilog.warn(DOMAIN, TAG, 'setWindowSystemBarProperties failed: %{public}d', error.code);
    });
  }

  static async startMovingWindow(): Promise<void> {
    const mainWindow = WindowChromeService.mainWindow;
    if (mainWindow === null || !WindowChromeService.customChromeEnabled) {
      return;
    }
    try {
      await mainWindow.startMoving();
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'startMoving failed: %{public}d', err.code);
    }
  }

  /** 主窗口最大化（非沉浸式，撑满屏幕并保留窗口装饰） */
  static async maximizeMainWindow(): Promise<void> {
    const mainWindow = WindowChromeService.mainWindow;
    if (mainWindow === null) {
      return;
    }
    try {
      await mainWindow.maximize(window.MaximizePresentation.EXIT_IMMERSIVE);
      WindowChromeService.windowStatus = window.WindowStatusType.MAXIMIZE;
      WindowChromeService.didMaximizeForWorkspace = true;
      WindowChromeService.notifyChromeStateChanged();
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'maximize failed: %{public}d', err.code);
    }
  }

  /** 离开工作区后恢复进入前的窗口尺寸 */
  static async restoreMainWindowAfterWorkspace(): Promise<void> {
    if (!WindowChromeService.didMaximizeForWorkspace) {
      return;
    }
    const mainWindow = WindowChromeService.mainWindow;
    if (mainWindow === null) {
      WindowChromeService.didMaximizeForWorkspace = false;
      return;
    }
    try {
      await mainWindow.recover();
      WindowChromeService.windowStatus = mainWindow.getWindowStatus();
      WindowChromeService.didMaximizeForWorkspace = false;
      WindowChromeService.notifyChromeStateChanged();
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'recover failed: %{public}d', err.code);
      WindowChromeService.didMaximizeForWorkspace = false;
    }
  }
}
