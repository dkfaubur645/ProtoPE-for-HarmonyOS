import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  WEB_SEARCH_API_KEY_SLOT,
  WEB_SEARCH_PREF_KEY,
  WEB_SEARCH_RESULT_COUNT_DEFAULT
} from '../common/shared/constants';
import { WebSearchConfig, WebSearchProviderId } from '../model/WebSearchTypes';
import { PreferencesService } from './PreferencesService';
import { SecureStorageService } from './SecureStorageService';
import { AppConfigNotifier } from './AppConfigNotifier';

const TAG: string = 'WebSearchConfigService';
const DOMAIN: number = 0x0000;

class WebSearchConfigRecord {
  provider: string = 'bocha';
  resultCount: number = WEB_SEARCH_RESULT_COUNT_DEFAULT;
}

/** 联网搜索配置（Provider/条数 + 加密 API Key） */
export class WebSearchConfigService {
  static async loadConfig(): Promise<WebSearchConfig> {
    const raw = await PreferencesService.readJson(
      WEB_SEARCH_PREF_KEY,
      `{"provider":"bocha","resultCount":${WEB_SEARCH_RESULT_COUNT_DEFAULT}}`
    );
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const config = new WebSearchConfig();
    const provider = obj['provider'] as string;
    config.provider = provider === 'metaso' ? 'metaso' : 'bocha';
    const count = obj['resultCount'] as number;
    config.resultCount = count > 0 ? count : WEB_SEARCH_RESULT_COUNT_DEFAULT;
    return config;
  }

  static async saveConfig(config: WebSearchConfig): Promise<void> {
    const record = new WebSearchConfigRecord();
    record.provider = config.provider;
    record.resultCount = config.resultCount;
    await PreferencesService.writeJson(WEB_SEARCH_PREF_KEY, JSON.stringify(record));
    AppConfigNotifier.notifyChanged();
  }

  static async loadApiKey(): Promise<string> {
    return await SecureStorageService.loadNamedSecret(WEB_SEARCH_API_KEY_SLOT);
  }

  static async saveApiKey(plainText: string): Promise<void> {
    await SecureStorageService.saveNamedSecret(WEB_SEARCH_API_KEY_SLOT, plainText);
    AppConfigNotifier.notifyChanged();
  }

  static async isConfigured(): Promise<boolean> {
    if (await SecureStorageService.hasNamedSecret(WEB_SEARCH_API_KEY_SLOT)) {
      const key = await WebSearchConfigService.loadApiKey();
      if (key.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  static getProviderLabel(provider: WebSearchProviderId): string {
    return provider === 'metaso' ? '秘塔' : '博查';
  }
}
