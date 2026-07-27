import { util } from '@kit.ArkTS';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { findProviderPreset } from '../common/shared/aiProviderPresets';
import { MODEL_CONFIG_KEY } from '../common/shared/constants';
import { AIConfig, AIProviderId } from '../model/AIConfigTypes';
import { ModelConfigEntry, ModelConfigSnapshot, ResolvedModelConfig } from '../model/ModelConfigTypes';
import { PreferencesService } from './PreferencesService';
import { SecureStorageService } from './SecureStorageService';

const TAG: string = 'ModelConfigService';
const DOMAIN: number = 0x0000;
const LEGACY_API_KEY_SLOT: string = 'ai_api_key';

class ModelConfigEntryRecord {
  id: string = '';
  name: string = '';
  template: string = 'deepseek';
  modelId: string = '';
  baseUrl: string = '';
  enabled: boolean = true;
  sortOrder: number = 0;
}

class ModelConfigSnapshotRecord {
  entries: ModelConfigEntryRecord[] = [];
  activeEntryId: string = '';
}

/** 多模型配置持久化（对齐 protope-electron ModelConfigEntry） */
export class ModelConfigService {
  private static snapshot: ModelConfigSnapshot = new ModelConfigSnapshot();
  private static apiKeyCache: Map<string, string> = new Map<string, string>();
  private static loaded: boolean = false;

  static async ensureLoaded(): Promise<void> {
    if (ModelConfigService.loaded) {
      return;
    }
    await ModelConfigService.loadInternal();
    ModelConfigService.loaded = true;
  }

  static getSnapshot(): ModelConfigSnapshot {
    return ModelConfigService.snapshot;
  }

  static getEntries(): ModelConfigEntry[] {
    return ModelConfigService.snapshot.entries.slice();
  }

  static findEntryById(entryId: string): ModelConfigEntry | null {
    for (let i = 0; i < ModelConfigService.snapshot.entries.length; i++) {
      if (ModelConfigService.snapshot.entries[i].id === entryId) {
        return ModelConfigService.snapshot.entries[i];
      }
    }
    return null;
  }

  static async getApiKeyForEntry(entryId: string): Promise<string> {
    if (ModelConfigService.apiKeyCache.has(entryId)) {
      return ModelConfigService.apiKeyCache.get(entryId) ?? '';
    }
    const key = await SecureStorageService.loadNamedSecret(ModelConfigService.apiKeySlot(entryId));
    if (key.length > 0) {
      ModelConfigService.apiKeyCache.set(entryId, key);
    }
    return key;
  }

  static async saveApiKeyForEntry(entryId: string, plainText: string): Promise<void> {
    if (plainText.length === 0) {
      return;
    }
    await SecureStorageService.saveNamedSecret(ModelConfigService.apiKeySlot(entryId), plainText);
    ModelConfigService.apiKeyCache.set(entryId, plainText);
  }

  static async resolveActive(): Promise<ResolvedModelConfig> {
    await ModelConfigService.ensureLoaded();
    const result = new ResolvedModelConfig();
    let entry: ModelConfigEntry | null = null;
    if (ModelConfigService.snapshot.activeEntryId.length > 0) {
      entry = ModelConfigService.findEntryById(ModelConfigService.snapshot.activeEntryId);
    }
    if (entry === null) {
      for (let i = 0; i < ModelConfigService.snapshot.entries.length; i++) {
        if (ModelConfigService.snapshot.entries[i].enabled) {
          entry = ModelConfigService.snapshot.entries[i];
          break;
        }
      }
    }
    if (entry === null && ModelConfigService.snapshot.entries.length > 0) {
      entry = ModelConfigService.snapshot.entries[0];
    }
    if (entry === null) {
      result.config = await PreferencesService.loadAIConfig();
      result.apiKey = await SecureStorageService.loadApiKey();
      return result;
    }
    result.entryId = entry.id;
    result.config = ModelConfigService.entryToAIConfig(entry);
    result.apiKey = await ModelConfigService.getApiKeyForEntry(entry.id);
    return result;
  }

  static async saveEntry(
    entry: ModelConfigEntry,
    apiKeyInput: string,
    setActive: boolean = false
  ): Promise<void> {
    await ModelConfigService.ensureLoaded();
    let replaced = false;
    for (let i = 0; i < ModelConfigService.snapshot.entries.length; i++) {
      if (ModelConfigService.snapshot.entries[i].id === entry.id) {
        ModelConfigService.snapshot.entries[i] = entry;
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      ModelConfigService.snapshot.entries.push(entry);
    }
    if (apiKeyInput.length > 0) {
      await ModelConfigService.saveApiKeyForEntry(entry.id, apiKeyInput);
    }
    if (setActive || ModelConfigService.snapshot.activeEntryId.length === 0) {
      ModelConfigService.snapshot.activeEntryId = entry.id;
    }
    await ModelConfigService.persistSnapshot();
    await ModelConfigService.syncLegacySingleConfig(entry, apiKeyInput);
  }

  static async deleteEntry(entryId: string): Promise<void> {
    await ModelConfigService.ensureLoaded();
    const next: ModelConfigEntry[] = [];
    for (let i = 0; i < ModelConfigService.snapshot.entries.length; i++) {
      if (ModelConfigService.snapshot.entries[i].id !== entryId) {
        next.push(ModelConfigService.snapshot.entries[i]);
      }
    }
    ModelConfigService.snapshot.entries = next;
    if (ModelConfigService.snapshot.activeEntryId === entryId) {
      ModelConfigService.snapshot.activeEntryId =
        next.length > 0 ? next[0].id : '';
    }
    ModelConfigService.apiKeyCache.delete(entryId);
    await SecureStorageService.removeNamedSecret(ModelConfigService.apiKeySlot(entryId)).catch(() => {
      hilog.warn(DOMAIN, TAG, 'remove model api key failed');
    });
    await ModelConfigService.persistSnapshot();
  }

  static isEntryConfigured(entry: ModelConfigEntry, apiKey: string): boolean {
    const preset = findProviderPreset(entry.template);
    const requiresKey = preset !== null ? preset.requiresApiKey : true;
    if (entry.modelId.trim().length === 0) {
      return false;
    }
    if (requiresKey && apiKey.trim().length === 0) {
      return false;
    }
    return true;
  }

  static getTemplateLabel(template: AIProviderId): string {
    const preset = findProviderPreset(template);
    return preset !== null ? preset.label : template;
  }

  private static apiKeySlot(entryId: string): string {
    return `model_api_key_${entryId}`;
  }

  private static entryToAIConfig(entry: ModelConfigEntry): AIConfig {
    const config = new AIConfig();
    config.providerId = entry.template;
    config.modelId = entry.modelId;
    config.baseUrl = entry.baseUrl;
    if (config.baseUrl.length === 0) {
      const preset = findProviderPreset(entry.template);
      if (preset !== null) {
        config.baseUrl = preset.defaultBaseUrl;
      }
    }
    if (config.modelId.length === 0) {
      const preset = findProviderPreset(entry.template);
      if (preset !== null) {
        config.modelId = preset.defaultModelId;
      }
    }
    return config;
  }

  private static async syncLegacySingleConfig(entry: ModelConfigEntry, apiKeyInput: string): Promise<void> {
    const config = ModelConfigService.entryToAIConfig(entry);
    await PreferencesService.saveAIConfig(config);
    if (apiKeyInput.length > 0) {
      await SecureStorageService.saveApiKey(apiKeyInput);
    } else {
      const cached = await ModelConfigService.getApiKeyForEntry(entry.id);
      if (cached.length > 0) {
        await SecureStorageService.saveApiKey(cached);
      }
    }
  }

  private static async persistSnapshot(): Promise<void> {
    const record = new ModelConfigSnapshotRecord();
    record.activeEntryId = ModelConfigService.snapshot.activeEntryId;
    for (let i = 0; i < ModelConfigService.snapshot.entries.length; i++) {
      const src = ModelConfigService.snapshot.entries[i];
      const item = new ModelConfigEntryRecord();
      item.id = src.id;
      item.name = src.name;
      item.template = src.template;
      item.modelId = src.modelId;
      item.baseUrl = src.baseUrl;
      item.enabled = src.enabled;
      item.sortOrder = src.sortOrder;
      record.entries.push(item);
    }
    await PreferencesService.writeJson(MODEL_CONFIG_KEY, JSON.stringify(record));
  }

  private static async loadInternal(): Promise<void> {
    const raw = await PreferencesService.readJson(MODEL_CONFIG_KEY, '');
    if (raw.length > 0) {
      ModelConfigService.snapshot = ModelConfigService.parseSnapshot(raw);
      if (ModelConfigService.snapshot.entries.length > 0) {
        return;
      }
    }
    await ModelConfigService.migrateLegacyConfig();
  }

  private static async migrateLegacyConfig(): Promise<void> {
    const legacyConfig = await PreferencesService.loadAIConfig();
    const legacyKey = await SecureStorageService.loadApiKey();
    const entry = new ModelConfigEntry();
    entry.id = util.generateRandomUUID(true);
    entry.name = `${ModelConfigService.getTemplateLabel(legacyConfig.providerId)} · ${legacyConfig.modelId}`;
    entry.template = legacyConfig.providerId;
    entry.modelId = legacyConfig.modelId;
    entry.baseUrl = legacyConfig.baseUrl;
    entry.enabled = true;
    entry.sortOrder = 0;
    ModelConfigService.snapshot.entries = [entry];
    ModelConfigService.snapshot.activeEntryId = entry.id;
    if (legacyKey.length > 0) {
      await ModelConfigService.saveApiKeyForEntry(entry.id, legacyKey);
    } else if (await SecureStorageService.hasNamedSecret(LEGACY_API_KEY_SLOT)) {
      const key = await SecureStorageService.loadNamedSecret(LEGACY_API_KEY_SLOT);
      if (key.length > 0) {
        await ModelConfigService.saveApiKeyForEntry(entry.id, key);
      }
    }
    await ModelConfigService.persistSnapshot();
    hilog.info(DOMAIN, TAG, 'migrated legacy single model config');
  }

  private static parseSnapshot(raw: string): ModelConfigSnapshot {
    const snapshot = new ModelConfigSnapshot();
    const record: ModelConfigSnapshotRecord = JSON.parse(raw) as ModelConfigSnapshotRecord;
    snapshot.activeEntryId = record.activeEntryId.length > 0 ? record.activeEntryId : '';
    for (let i = 0; i < record.entries.length; i++) {
      const item: ModelConfigEntryRecord = record.entries[i];
      const entry = new ModelConfigEntry();
      entry.id = item.id.length > 0 ? item.id : '';
      entry.name = item.name;
      const template: string = item.template.length > 0 ? item.template : 'deepseek';
      entry.template = ModelConfigService.normalizeTemplate(template);
      entry.modelId = item.modelId;
      entry.baseUrl = item.baseUrl;
      entry.enabled = item.enabled;
      entry.sortOrder = item.sortOrder >= 0 ? item.sortOrder : i;
      if (entry.id.length > 0) {
        snapshot.entries.push(entry);
      }
    }
    snapshot.entries.sort((a: ModelConfigEntry, b: ModelConfigEntry): number => a.sortOrder - b.sortOrder);
    return snapshot;
  }

  private static normalizeTemplate(value: string): AIProviderId {
    if (value === 'qwen' || value === 'xiaomi' || value === 'volces_coding' ||
      value === 'bailian_coding' || value === 'custom' || value === 'ollama') {
      return value as AIProviderId;
    }
    return 'deepseek';
  }
}
