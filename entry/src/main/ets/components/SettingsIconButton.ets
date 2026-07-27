import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { IconButton } from './IconButton';
import { SettingsWindowService } from '../service/SettingsWindowService';

const TAG: string = 'SettingsIconButton';
const DOMAIN: number = 0x0000;

/** 顶栏设置入口：优先打开独立设置子窗口，失败时回退全页 Settings */
@Component
export struct SettingsIconButton {
  build() {
    IconButton({
      icon: $r('sys.symbol.gearshape'),
      useSymbol: true,
      accessibilityLabel: $r('app.string.settings_title'),
      action: () => {
        this.openSettings();
      }
    })
  }

  private openSettings(): void {
    SettingsWindowService.open().then((opened: boolean) => {
      if (!opened) {
        this.getUIContext().getRouter().pushUrl({ url: 'pages/Settings' }).catch((error: BusinessError) => {
          hilog.error(DOMAIN, TAG, 'navigate settings failed: %{public}d', error.code);
        });
      }
    }).catch((error: Error) => {
      hilog.warn(DOMAIN, TAG, 'open settings window failed: %{public}s', error.message);
      this.getUIContext().getRouter().pushUrl({ url: 'pages/Settings' }).catch((error: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'navigate settings failed: %{public}d', error.code);
      });
    });
  }
}
