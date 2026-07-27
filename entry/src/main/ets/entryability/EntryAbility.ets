import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { webview } from '@kit.ArkWeb';
import { FileService } from '../service/FileService';
import { ProjectViewModel } from '../viewmodel/ProjectViewModel';
import { AIConfigStore } from '../service/AIConfigStore';
import { WritePermissionService } from '../service/WritePermissionService';
import { ThemeService } from '../service/ThemeService';
import { WindowChromeService } from '../service/WindowChromeService';
import { SettingsWindowService } from '../service/SettingsWindowService';
import { LaunchIntentService } from '../service/LaunchIntentService';
import { ExpertMessageActionService } from '../service/ExpertMessageActionService';

const TAG: string = 'EntryAbility';
const DOMAIN: number = 0x0000;

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    try {
      this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'Failed to set colorMode. Cause: %{public}s', JSON.stringify(error));
    }
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onCreate');
    try {
      webview.WebviewController.initializeWebEngine();
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'initializeWebEngine failed: %{public}s', JSON.stringify(error));
    }
    FileService.init(this.context);
    ProjectViewModel.getInstance().initialize(this.context);
    ExpertMessageActionService.initialize(this.context);
    AIConfigStore.initialize(this.context);
    WritePermissionService.getInstance().initialize(this.context);
    AIConfigStore.reload().then(() => {
      ThemeService.applyTheme(this.context, AIConfigStore.getUserPreferences().theme);
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'AIConfigStore reload failed: %{public}s', error.message);
    });
    LaunchIntentService.handleWant(want);
  }

  onNewWant(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onNewWant');
    LaunchIntentService.handleWant(want);
  }

  onDestroy(): void {
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onDestroy');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onWindowStageCreate');
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'Failed to load Index page. Cause: %{public}s', JSON.stringify(err));
        return;
      }
      hilog.info(DOMAIN, TAG, 'Succeeded in loading Index page.');
      EntryAbility.applyWindowChrome(windowStage);
    });
  }

  /** 窗口背景与 2in1 自定义标题栏（系统三键 + 导航栏避让） */
  private static applyWindowChrome(windowStage: window.WindowStage): void {
    windowStage.getMainWindow().then((mainWindow: window.Window) => {
      WindowChromeService.bindMainWindow(mainWindow);
      WindowChromeService.setupCustomChrome();
      SettingsWindowService.bindWindowStage(windowStage);
    }).catch((error: BusinessError) => {
      hilog.warn(DOMAIN, TAG, 'getMainWindow failed: %{public}d', error.code);
    });
  }

  onWindowStageDestroy(): void {
    WindowChromeService.clearChromeStateListeners();
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onWindowStageDestroy');
  }

  onForeground(): void {
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onForeground');
  }

  onBackground(): void {
    hilog.info(DOMAIN, TAG, 'ProtoPE EntryAbility onBackground');
  }
}
