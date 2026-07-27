/** LLM Provider ID，对齐 spec §11.6 */
export type AIProviderId =
  | 'deepseek'
  | 'qwen'
  | 'xiaomi'
  | 'volces_coding'
  | 'bailian_coding'
  | 'custom'
  | 'ollama';

/** 设置页分段 Tab */
export type SettingsSection = 'general' | 'model' | 'experts' | 'templates' | 'shortcuts' | 'webSearch' | 'about';

/** 主题模式 */
export type ThemeMode = 'light' | 'dark' | 'system';

/** AI 模型配置（不含 API Key 明文） */
export class AIConfig {
  providerId: AIProviderId = 'deepseek';
  baseUrl: string = '';
  modelId: string = '';
}

/** 用户偏好（general） */
export class UserPreferences {
  theme: ThemeMode = 'system';
  chatAiDisclaimerDismissed: boolean = false;
}

/** Provider 预设条目 */
export class AIProviderPreset {
  id: AIProviderId = 'deepseek';
  label: string = '';
  defaultBaseUrl: string = '';
  defaultModelId: string = '';
  requiresApiKey: boolean = true;

  constructor(
    id: AIProviderId,
    label: string,
    defaultBaseUrl: string,
    defaultModelId: string,
    requiresApiKey: boolean
  ) {
    this.id = id;
    this.label = label;
    this.defaultBaseUrl = defaultBaseUrl;
    this.defaultModelId = defaultModelId;
    this.requiresApiKey = requiresApiKey;
  }
}

/** secure-secrets.json 中单条加密密钥记录 */
export class EncryptedSecretEntry {
  slot: string = '';
  nonceB64: string = '';
  cipherB64: string = '';
  /** huks | software；模拟器 HUKS 不可用时为 software */
  backend: string = 'huks';
}

/** secure-secrets.json 根结构 */
export class SecureSecretsStore {
  entries: EncryptedSecretEntry[] = [];
}

/** 连接测试结果 */
export class ConnectionTestResult {
  success: boolean = false;
  message: string = '';

  constructor(success: boolean, message: string) {
    this.success = success;
    this.message = message;
  }
}
