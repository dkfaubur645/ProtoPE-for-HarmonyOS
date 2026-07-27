import { util } from '@kit.ArkTS';
import { common } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  findProviderPreset,
  getProviderSelectOptions,
  providerIdFromSelectIndex,
  selectIndexFromProviderId
} from '../common/shared/aiProviderPresets';
import { AIConfig, AIProviderId, ConnectionTestResult, SettingsSection, ThemeMode, UserPreferences } from '../model/AIConfigTypes';
import { ExpertProfile } from '../model/ExpertTypes';
import { ModelConfigEntry } from '../model/ModelConfigTypes';
import { TemplateLibraryItem } from '../model/TemplateTypes';
import { getDefaultShortcutMap, ShortcutMap } from '../model/ShortcutTypes';
import { AIConfigStore } from '../service/AIConfigStore';
import { ModelConfigService } from '../service/ModelConfigService';
import { ShortcutService } from '../service/ShortcutService';
import { TemplateLibraryService } from '../service/TemplateLibraryService';
import { ThemeService } from '../service/ThemeService';
import { AIService } from '../service/AIService';
import { WEB_SEARCH_RESULT_COUNT_DEFAULT } from '../common/shared/constants';
import { WebSearchConfig, WebSearchProviderId, WebSearchRequest } from '../model/WebSearchTypes';
import { ExpertConfigService } from '../service/ExpertConfigService';
import { WebSearchConfigService } from '../service/WebSearchConfigService';
import { WebSearchService } from '../service/WebSearchService';
import { AppConfigNotifier } from '../service/AppConfigNotifier';
import { AppState } from './AppState';
import { ProjectViewModel } from './ProjectViewModel';

const TAG: string = 'SettingsViewModel';
const DOMAIN: number = 0x0000;

export type ModelSettingsView = 'list' | 'edit';
export type ExpertSettingsView = 'list' | 'edit';

/** 设置页 ViewModel */
export class SettingsViewModel {
  private static instance: SettingsViewModel | null = null;

  aiConfig: AIConfig = new AIConfig();
  userPreferences: UserPreferences = new UserPreferences();
  apiKeyInput: string = '';
  hasStoredApiKey: boolean = false;
  providerSelectIndex: number = 0;
  providerOptions: SelectOption[] = getProviderSelectOptions();
  activeSection: SettingsSection = 'model';
  isSaving: boolean = false;
  isTesting: boolean = false;
  statusMessage: string = '';
  webSearchProvider: WebSearchProviderId = 'bocha';
  webSearchResultCount: number = WEB_SEARCH_RESULT_COUNT_DEFAULT;
  webSearchApiKeyInput: string = '';
  hasStoredWebSearchApiKey: boolean = false;
  experts: ExpertProfile[] = [];
  expertFormName: string = '';
  expertFormPrompt: string = '';
  editingExpertId: string = '';
  templates: TemplateLibraryItem[] = [];
  shortcutMap: ShortcutMap = getDefaultShortcutMap();
  modelView: ModelSettingsView = 'list';
  expertView: ExpertSettingsView = 'list';
  modelEntries: ModelConfigEntry[] = [];
  modelConfiguredMap: Record<string, boolean> = {};
  editingModelId: string = '';
  modelFormName: string = '';
  modelFormTemplate: AIProviderId = 'deepseek';
  modelFormModelId: string = '';
  modelFormBaseUrl: string = '';
  modelFormApiKey: string = '';
  modelFormEnabled: boolean = true;
  modelFormProviderIndex: number = 0;

  static getInstance(): SettingsViewModel {
    if (SettingsViewModel.instance === null) {
      SettingsViewModel.instance = new SettingsViewModel();
    }
    return SettingsViewModel.instance;
  }

  async loadAll(): Promise<void> {
    await AIConfigStore.reload();
    this.aiConfig = AIConfigStore.getAIConfig();
    this.userPreferences = AIConfigStore.getUserPreferences();
    this.hasStoredApiKey = AIConfigStore.getHasStoredApiKey();
    const modelKey = AIConfigStore.getApiKey();
    if (modelKey.length > 0) {
      this.apiKeyInput = modelKey;
    }
    if (this.aiConfig.providerId === 'ollama') {
      this.aiConfig.providerId = 'deepseek';
      const fallback = findProviderPreset('deepseek');
      if (fallback !== null) {
        this.aiConfig.baseUrl = fallback.defaultBaseUrl;
        this.aiConfig.modelId = fallback.defaultModelId;
      }
    }
    this.providerSelectIndex = selectIndexFromProviderId(this.aiConfig.providerId);
    await this.reloadModelEntries();
    const webConfig = await WebSearchConfigService.loadConfig();
    this.webSearchProvider = webConfig.provider;
    this.webSearchResultCount = webConfig.resultCount;
    this.hasStoredWebSearchApiKey = await WebSearchConfigService.isConfigured();
    if (this.hasStoredWebSearchApiKey) {
      const webKey = await WebSearchConfigService.loadApiKey();
      if (webKey.length > 0) {
        this.webSearchApiKeyInput = webKey;
      }
    }
    this.experts = await ExpertConfigService.loadExperts();
    this.templates = await TemplateLibraryService.list();
    this.shortcutMap = await ShortcutService.load();
    this.statusMessage = '';
    hilog.info(DOMAIN, TAG, 'settings loaded models=%{public}d webKey=%{public}s',
      this.modelEntries.length, this.hasStoredWebSearchApiKey ? 'yes' : 'no');
  }

  async reloadModelEntries(): Promise<void> {
    await ModelConfigService.ensureLoaded();
    this.modelEntries = ModelConfigService.getEntries();
    const configured: Record<string, boolean> = {};
    for (let i = 0; i < this.modelEntries.length; i++) {
      const entry = this.modelEntries[i];
      const apiKey = await ModelConfigService.getApiKeyForEntry(entry.id);
      configured[entry.id] = ModelConfigService.isEntryConfigured(entry, apiKey);
    }
    this.modelConfiguredMap = configured;
  }

  beginNewModel(): void {
    this.modelView = 'edit';
    this.editingModelId = '';
    this.modelFormName = '';
    this.modelFormTemplate = 'deepseek';
    this.modelFormProviderIndex = 0;
    const preset = findProviderPreset('deepseek');
    this.modelFormModelId = preset !== null ? preset.defaultModelId : '';
    this.modelFormBaseUrl = preset !== null ? preset.defaultBaseUrl : '';
    this.modelFormApiKey = '';
    this.modelFormEnabled = true;
  }

  async beginEditModel(modelId: string): Promise<void> {
    const entry = ModelConfigService.findEntryById(modelId);
    if (entry === null) {
      return;
    }
    this.modelView = 'edit';
    this.editingModelId = entry.id;
    this.modelFormName = entry.name;
    this.modelFormTemplate = entry.template;
    this.modelFormProviderIndex = selectIndexFromProviderId(entry.template);
    this.modelFormModelId = entry.modelId;
    this.modelFormBaseUrl = entry.baseUrl;
    this.modelFormEnabled = entry.enabled;
    const apiKey = await ModelConfigService.getApiKeyForEntry(entry.id);
    this.modelFormApiKey = apiKey;
  }

  backToModelList(): void {
    this.modelView = 'list';
    this.editingModelId = '';
  }

  onModelProviderSelected(index: number): void {
    this.modelFormProviderIndex = index;
    this.modelFormTemplate = providerIdFromSelectIndex(index);
    const preset = findProviderPreset(this.modelFormTemplate);
    if (preset !== null && this.modelFormTemplate !== 'custom') {
      this.modelFormBaseUrl = preset.defaultBaseUrl;
      if (this.modelFormModelId.length === 0) {
        this.modelFormModelId = preset.defaultModelId;
      }
    }
  }

  async saveModelForm(): Promise<void> {
    const name = this.modelFormName.trim();
    if (name.length === 0) {
      throw new Error('请输入显示名称');
    }
    if (this.modelFormModelId.trim().length === 0) {
      throw new Error('请输入模型 ID');
    }
    const entry = new ModelConfigEntry();
    entry.id = this.editingModelId.length > 0 ? this.editingModelId : util.generateRandomUUID(true);
    entry.name = name;
    entry.template = this.modelFormTemplate;
    entry.modelId = this.modelFormModelId.trim();
    entry.baseUrl = this.modelFormBaseUrl.trim();
    entry.enabled = this.modelFormEnabled;
    entry.sortOrder = this.modelEntries.length;
    if (this.editingModelId.length > 0) {
      const existing = ModelConfigService.findEntryById(this.editingModelId);
      if (existing !== null) {
        entry.sortOrder = existing.sortOrder;
      }
    }
    await ModelConfigService.saveEntry(entry, this.modelFormApiKey.trim(), true);
    await AIConfigStore.reload();
    this.aiConfig = AIConfigStore.getAIConfig();
    this.apiKeyInput = AIConfigStore.getApiKey();
    this.hasStoredApiKey = AIConfigStore.getHasStoredApiKey();
    await this.reloadModelEntries();
    this.modelView = 'list';
    this.editingModelId = '';
    AppConfigNotifier.notifyChanged();
  }

  async deleteModel(modelId: string): Promise<void> {
    await ModelConfigService.deleteEntry(modelId);
    await AIConfigStore.reload();
    this.aiConfig = AIConfigStore.getAIConfig();
    this.apiKeyInput = AIConfigStore.getApiKey();
    this.hasStoredApiKey = AIConfigStore.getHasStoredApiKey();
    await this.reloadModelEntries();
    AppConfigNotifier.notifyChanged();
  }

  async testModelFormConnection(): Promise<ConnectionTestResult> {
    const config = new AIConfig();
    config.providerId = this.modelFormTemplate;
    config.modelId = this.modelFormModelId.trim();
    config.baseUrl = this.modelFormBaseUrl.trim();
    let apiKey = this.modelFormApiKey.trim();
    if (apiKey.length === 0 && this.editingModelId.length > 0) {
      apiKey = await ModelConfigService.getApiKeyForEntry(this.editingModelId);
    }
    return await AIService.testConnection(config, apiKey);
  }

  onProviderSelected(index: number): void {
    this.providerSelectIndex = index;
    const providerId = providerIdFromSelectIndex(index);
    this.aiConfig.providerId = providerId;
    const preset = findProviderPreset(providerId);
    if (preset !== null && providerId !== 'custom') {
      this.aiConfig.baseUrl = preset.defaultBaseUrl;
      this.aiConfig.modelId = preset.defaultModelId;
    }
  }

  onThemeSelected(theme: ThemeMode): void {
    this.userPreferences.theme = theme;
  }

  async saveModelOnly(): Promise<void> {
    await AIConfigStore.saveAll(this.aiConfig, this.userPreferences, this.apiKeyInput);
    this.hasStoredApiKey = AIConfigStore.getHasStoredApiKey();
  }

  async saveAll(): Promise<void> {
    this.isSaving = true;
    try {
      await AIConfigStore.saveAll(this.aiConfig, this.userPreferences, this.apiKeyInput);
      this.hasStoredApiKey = AIConfigStore.getHasStoredApiKey();
      const webConfig = new WebSearchConfig();
      webConfig.provider = this.webSearchProvider;
      webConfig.resultCount = this.webSearchResultCount;
      await WebSearchConfigService.saveConfig(webConfig);
      if (this.webSearchApiKeyInput.length > 0) {
        await WebSearchConfigService.saveApiKey(this.webSearchApiKeyInput);
        this.hasStoredWebSearchApiKey = true;
      }
      await ShortcutService.save(this.shortcutMap);
      this.statusMessage = '已保存';
    } finally {
      this.isSaving = false;
    }
  }

  async testConnection(): Promise<ConnectionTestResult> {
    this.isTesting = true;
    try {
      let apiKey = this.apiKeyInput;
      if (apiKey.length === 0) {
        apiKey = AIConfigStore.getApiKey();
      }
      return await AIService.testConnection(this.aiConfig, apiKey);
    } finally {
      this.isTesting = false;
    }
  }

  async saveWebSearchOnly(): Promise<void> {
    const webConfig = new WebSearchConfig();
    webConfig.provider = this.webSearchProvider;
    webConfig.resultCount = this.webSearchResultCount;
    await WebSearchConfigService.saveConfig(webConfig);
    if (this.webSearchApiKeyInput.length > 0) {
      await WebSearchConfigService.saveApiKey(this.webSearchApiKeyInput);
      this.hasStoredWebSearchApiKey = true;
    } else if (this.hasStoredWebSearchApiKey) {
      this.hasStoredWebSearchApiKey = await WebSearchConfigService.isConfigured();
    }
    AppConfigNotifier.notifyChanged();
  }

  async saveShortcutsOnly(): Promise<void> {
    await ShortcutService.save(this.shortcutMap);
  }

  async testWebSearchConnection(): Promise<ConnectionTestResult> {
    let apiKey = this.webSearchApiKeyInput.trim();
    if (apiKey.length === 0) {
      if (this.hasStoredWebSearchApiKey) {
        apiKey = await WebSearchConfigService.loadApiKey();
      }
    }
    if (apiKey.length === 0) {
      return new ConnectionTestResult(false, '请填写联网搜索 API Key');
    }
    const request = new WebSearchRequest();
    request.provider = this.webSearchProvider;
    request.apiKey = apiKey;
    request.query = 'ProtoPE';
    request.count = 1;
    try {
      await WebSearchService.search(request);
      return new ConnectionTestResult(true, '联网搜索连接成功');
    } catch (error) {
      const message = error instanceof Error && error.message.length > 0 ? error.message : '连接测试失败';
      return new ConnectionTestResult(false, message);
    }
  }

  getAppVersionLabel(): string {
    return AppState.APP_VERSION;
  }

  beginNewExpert(): void {
    this.expertView = 'edit';
    this.editingExpertId = '';
    this.expertFormName = '';
    this.expertFormPrompt = '';
  }

  beginEditExpert(expertId: string): void {
    const expert = ExpertConfigService.findExpertById(this.experts, expertId);
    if (expert === null) {
      return;
    }
    this.expertView = 'edit';
    this.editingExpertId = expert.id;
    this.expertFormName = expert.name;
    this.expertFormPrompt = expert.prompt;
  }

  backToExpertList(): void {
    this.expertView = 'list';
    this.editingExpertId = '';
    this.expertFormName = '';
    this.expertFormPrompt = '';
  }

  async saveExpertForm(): Promise<void> {
    const name = this.expertFormName.trim();
    const prompt = this.expertFormPrompt.trim();
    if (name.length === 0) {
      throw new Error('请输入专家名称');
    }
    if (prompt.length === 0) {
      throw new Error('请输入专家提示词');
    }
    const now = Date.now();
    if (this.editingExpertId.length > 0) {
      for (let i = 0; i < this.experts.length; i++) {
        if (this.experts[i].id === this.editingExpertId) {
          this.experts[i].name = name;
          this.experts[i].prompt = prompt;
          this.experts[i].updatedAt = now;
          break;
        }
      }
    } else {
      const expert = new ExpertProfile();
      expert.id = util.generateRandomUUID(true);
      expert.name = name;
      expert.prompt = prompt;
      expert.createdAt = now;
      expert.updatedAt = now;
      this.experts = [expert, ...this.experts];
    }
    await ExpertConfigService.saveExperts(this.experts);
    this.backToExpertList();
  }

  async deleteExpert(expertId: string): Promise<void> {
    const next: ExpertProfile[] = [];
    for (let i = 0; i < this.experts.length; i++) {
      if (this.experts[i].id !== expertId) {
        next.push(this.experts[i]);
      }
    }
    this.experts = next;
    if (this.editingExpertId === expertId) {
      this.backToExpertList();
    }
    await ExpertConfigService.saveExperts(this.experts);
  }

  async addTemplateFromPicker(): Promise<boolean> {
    const item = await ProjectViewModel.getInstance().addTemplateFromPicker();
    if (item === null) {
      return false;
    }
    this.templates = await TemplateLibraryService.list();
    return true;
  }

  async removeTemplate(templateId: string): Promise<void> {
    await TemplateLibraryService.remove(templateId);
    this.templates = await TemplateLibraryService.list();
  }

  updateShortcutLabel(index: number, label: string): void {
    if (index >= 0 && index < this.shortcutMap.bindings.length) {
      this.shortcutMap.bindings[index].label = label;
    }
  }

  applyTheme(context: common.Context): void {
    ThemeService.applyTheme(context, this.userPreferences.theme);
  }

  isModelConfigured(modelId: string): boolean {
    return this.modelConfiguredMap[modelId] === true;
  }
}
