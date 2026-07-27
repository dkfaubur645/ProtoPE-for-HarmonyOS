import { hilog } from '@kit.PerformanceAnalysisKit';
import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { AIConfig, AIProviderId, ThemeMode, UserPreferences } from '../model/AIConfigTypes';
import { findProviderPreset } from '../common/shared/aiProviderPresets';
import { USER_DATA_DIR } from '../common/shared/constants';
import { FileService } from './FileService';

const TAG: string = 'PreferencesService';
const DOMAIN: number = 0x0000;
const STORE_NAME: string = 'protope_user_data';
const AI_CONFIG_KEY: string = 'ai-config';
const USER_PREFERENCES_KEY: string = 'user-preferences';

class AIConfigRecord {
  providerId: string = 'deepseek';
  baseUrl: string = '';
  modelId: string = '';
}

class UserPreferencesRecord {
  theme: ThemeMode = 'system';
  chatAiDisclaimerDismissed: boolean = false;
}

/** 用户数据持久化（ArkData Preferences + 文件迁移回退） */
export class PreferencesService {
  private static context: common.Context | null = null;
  private static migrated: boolean = false;

  static initialize(context: common.Context): void {
    PreferencesService.context = context;
  }

  private static async getStore(): Promise<preferences.Preferences | null> {
    if (PreferencesService.context === null) {
      return null;
    }
    try {
      return await preferences.getPreferences(PreferencesService.context, STORE_NAME);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'getPreferences failed: %{public}d', err.code);
      return null;
    }
  }

  private static async migrateFromLegacyFiles(): Promise<void> {
    if (PreferencesService.migrated) {
      return;
    }
    PreferencesService.migrated = true;
    const store = await PreferencesService.getStore();
    if (store === null) {
      return;
    }
    const keys: string[] = [AI_CONFIG_KEY, USER_PREFERENCES_KEY, 'secure-secrets'];
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      try {
        const existing = await store.get(key, '') as string;
        if (existing.length > 0) {
          continue;
        }
        const legacy = await PreferencesService.readLegacyFile(key);
        if (legacy.length > 0) {
          await store.put(key, legacy);
          await store.flush();
          hilog.info(DOMAIN, TAG, 'migrated legacy key=%{public}s', key);
        }
      } catch (error) {
        hilog.warn(DOMAIN, TAG, 'migrate key=%{public}s skipped', key);
      }
    }
  }

  private static userDataDir(): string {
    return FileService.joinPath(FileService.getFilesDir(), USER_DATA_DIR);
  }

  private static filePath(key: string): string {
    return FileService.joinPath(PreferencesService.userDataDir(), `${key}.json`);
  }

  private static async readLegacyFile(key: string): Promise<string> {
    await FileService.mkdir(PreferencesService.userDataDir(), true);
    const path = PreferencesService.filePath(key);
    const exists = await FileService.exists(path);
    if (!exists) {
      return '';
    }
    try {
      return await FileService.readText(path);
    } catch (error) {
      return '';
    }
  }

  static async readJson(key: string, defaultValue: string): Promise<string> {
    await PreferencesService.migrateFromLegacyFiles();
    const store = await PreferencesService.getStore();
    if (store !== null) {
      try {
        const hasKey = await store.has(key);
        if (hasKey) {
          const value = await store.get(key, defaultValue) as string;
          if (typeof value === 'string' && value.length > 0) {
            return value;
          }
        }
      } catch (error) {
        hilog.warn(DOMAIN, TAG, 'readJson from preferences failed, key=%{public}s', key);
      }
    }
    try {
      const legacy = await PreferencesService.readLegacyFile(key);
      if (legacy.length > 0) {
        return legacy;
      }
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'readJson fallback to default, key=%{public}s', key);
    }
    return defaultValue;
  }

  static async writeJson(key: string, content: string): Promise<void> {
    await FileService.mkdir(PreferencesService.userDataDir(), true);
    await FileService.writeText(PreferencesService.filePath(key), content);
    const store = await PreferencesService.getStore();
    if (store !== null) {
      try {
        await store.put(key, content);
        await store.flush();
      } catch (error) {
        const err = error as BusinessError;
        hilog.error(DOMAIN, TAG, 'writeJson preferences failed: %{public}d', err.code);
        throw new Error(`保存配置失败（${err.code}）`);
      }
    }
  }

  static async loadAIConfig(): Promise<AIConfig> {
    const raw = await PreferencesService.readJson(
      AI_CONFIG_KEY,
      '{"providerId":"deepseek","baseUrl":"","modelId":""}'
    );
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const config = new AIConfig();
    config.providerId = obj['providerId'] as AIProviderId;
    config.baseUrl = obj['baseUrl'] as string;
    config.modelId = obj['modelId'] as string;
    if (config.baseUrl.length === 0) {
      const preset = findProviderPreset(config.providerId);
      if (preset !== null) {
        config.baseUrl = preset.defaultBaseUrl;
        config.modelId = preset.defaultModelId;
      }
    }
    return config;
  }

  static async saveAIConfig(config: AIConfig): Promise<void> {
    const record = new AIConfigRecord();
    record.providerId = config.providerId;
    record.baseUrl = config.baseUrl;
    record.modelId = config.modelId;
    await PreferencesService.writeJson(AI_CONFIG_KEY, JSON.stringify(record));
  }

  static async loadUserPreferences(): Promise<UserPreferences> {
    const raw = await PreferencesService.readJson(USER_PREFERENCES_KEY, '{"theme":"system"}');
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const prefs = new UserPreferences();
    prefs.theme = obj['theme'] as ThemeMode;
    if (obj['chatAiDisclaimerDismissed'] === true) {
      prefs.chatAiDisclaimerDismissed = true;
    }
    return prefs;
  }

  static async saveUserPreferences(prefs: UserPreferences): Promise<void> {
    const record = new UserPreferencesRecord();
    record.theme = prefs.theme;
    record.chatAiDisclaimerDismissed = prefs.chatAiDisclaimerDismissed;
    await PreferencesService.writeJson(USER_PREFERENCES_KEY, JSON.stringify(record));
  }
}
