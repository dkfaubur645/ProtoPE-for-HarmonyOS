import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { AIConfig, UserPreferences } from '../model/AIConfigTypes';
import { PreferencesService } from './PreferencesService';
import { SecureStorageService } from './SecureStorageService';
import { AppConfigNotifier } from './AppConfigNotifier';
import { ModelConfigService } from './ModelConfigService';

const TAG: string = 'AIConfigStore';
const DOMAIN: number = 0x0000;

/**
 * 全局 AI 配置与 API Key 缓存。
 * 应用启动时从持久化存储加载，设置页保存后同步更新，聊天等模块统一从此读取。
 */
export class AIConfigStore {
  private static initialized: boolean = false;
  private static aiConfig: AIConfig = new AIConfig();
  private static userPreferences: UserPreferences = new UserPreferences();
  private static apiKey: string = '';
  private static hasStoredApiKey: boolean = false;
  private static activeEntryId: string = '';

  static initialize(context: common.Context): void {
    PreferencesService.initialize(context);
  }

  static async reload(): Promise<void> {
    try {
      AIConfigStore.userPreferences = await PreferencesService.loadUserPreferences();
      const resolved = await ModelConfigService.resolveActive();
      AIConfigStore.aiConfig = resolved.config;
      AIConfigStore.apiKey = resolved.apiKey;
      AIConfigStore.activeEntryId = resolved.entryId;
      AIConfigStore.hasStoredApiKey = resolved.apiKey.length > 0 ||
        (resolved.entryId.length > 0 && await SecureStorageService.hasNamedSecret(`model_api_key_${resolved.entryId}`));
      if (AIConfigStore.hasStoredApiKey && AIConfigStore.apiKey.length === 0) {
        AIConfigStore.apiKey = await ModelConfigService.getApiKeyForEntry(resolved.entryId);
      }
      AIConfigStore.initialized = true;
      hilog.info(DOMAIN, TAG, 'reloaded provider=%{public}s hasKey=%{public}s entry=%{public}s',
        AIConfigStore.aiConfig.providerId,
        AIConfigStore.hasStoredApiKey ? 'yes' : 'no',
        AIConfigStore.activeEntryId);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'reload failed: %{public}d', err.code);
      throw new Error(`加载 AI 配置失败（${err.code}）`);
    }
  }

  static isInitialized(): boolean {
    return AIConfigStore.initialized;
  }

  static getAIConfig(): AIConfig {
    return AIConfigStore.aiConfig;
  }

  static getUserPreferences(): UserPreferences {
    return AIConfigStore.userPreferences;
  }

  static getApiKey(): string {
    return AIConfigStore.apiKey;
  }

  static getActiveEntryId(): string {
    return AIConfigStore.activeEntryId;
  }

  static getHasStoredApiKey(): boolean {
    return AIConfigStore.hasStoredApiKey || AIConfigStore.apiKey.length > 0;
  }

  static async saveAIConfig(config: AIConfig): Promise<void> {
    await PreferencesService.saveAIConfig(config);
    AIConfigStore.aiConfig = config;
  }

  static async saveUserPreferences(prefs: UserPreferences): Promise<void> {
    await PreferencesService.saveUserPreferences(prefs);
    AIConfigStore.userPreferences = prefs;
  }

  static async saveApiKey(plainText: string): Promise<void> {
    if (plainText.length > 0) {
      await SecureStorageService.saveApiKey(plainText);
      AIConfigStore.apiKey = plainText;
      AIConfigStore.hasStoredApiKey = true;
      if (AIConfigStore.activeEntryId.length > 0) {
        await ModelConfigService.saveApiKeyForEntry(AIConfigStore.activeEntryId, plainText);
      }
      AppConfigNotifier.notifyChanged();
    }
  }

  /** 设置页统一保存：模型配置 + 偏好 + API Key */
  static async saveAll(config: AIConfig, prefs: UserPreferences, apiKeyInput: string): Promise<void> {
    await AIConfigStore.saveUserPreferences(prefs);
    if (apiKeyInput.length > 0) {
      await AIConfigStore.saveApiKey(apiKeyInput);
    }
    AppConfigNotifier.notifyChanged();
  }

  static async applyResolvedEntry(): Promise<void> {
    const resolved = await ModelConfigService.resolveActive();
    AIConfigStore.aiConfig = resolved.config;
    AIConfigStore.apiKey = resolved.apiKey;
    AIConfigStore.activeEntryId = resolved.entryId;
    AIConfigStore.hasStoredApiKey = resolved.apiKey.length > 0;
  }
}
