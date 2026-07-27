import { common, ConfigurationConstant } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { ThemeMode } from '../model/AIConfigTypes';

const TAG: string = 'ThemeService';
const DOMAIN: number = 0x0000;

/** 应用主题：跟随系统 / 浅色 / 深色 */
export class ThemeService {
  static applyTheme(context: common.Context, theme: ThemeMode): void {
    try {
      const appContext = context.getApplicationContext();
      if (theme === 'light') {
        appContext.setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT);
      } else if (theme === 'dark') {
        appContext.setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_DARK);
      } else {
        appContext.setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
      }
      hilog.info(DOMAIN, TAG, 'theme applied: %{public}s', theme);
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'applyTheme failed');
    }
  }
}
