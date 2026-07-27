import { AIConfig, AIProviderId } from './AIConfigTypes';

/** 模型配置条目（API Key 存 SecureStorage，不入 JSON） */
export class ModelConfigEntry {
  id: string = '';
  name: string = '';
  template: AIProviderId = 'deepseek';
  modelId: string = '';
  baseUrl: string = '';
  enabled: boolean = true;
  sortOrder: number = 0;
}

/** 多模型配置快照 */
export class ModelConfigSnapshot {
  entries: ModelConfigEntry[] = [];
  activeEntryId: string = '';
}

/** 运行时解析结果（供 AIConfigStore / AIService 使用） */
export class ResolvedModelConfig {
  entryId: string = '';
  config: AIConfig = new AIConfig();
  apiKey: string = '';
}
