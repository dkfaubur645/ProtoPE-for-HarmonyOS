import type { AIProvider, ProviderConfig } from '@shared/types/ai'
import { OLLAMA_DEFAULT_BASE_URL } from '@shared/ai/ollamaUtils'

export const SETTINGS_AI_PROVIDERS: ProviderConfig[] = [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseURL: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    docsURL: 'https://platform.deepseek.com',
    description: 'DeepSeek 官方 OpenAI 兼容接口'
  },
  {
    id: 'qwen',
    label: 'Qwen（百炼按量）',
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    models: ['qwen-turbo', 'qwen-plus', 'qwen-max', 'qwen3-coder-plus'],
    docsURL: 'https://bailian.console.aliyun.com',
    description: '阿里百炼按量计费（API Key 以 sk- 开头）'
  },
  {
    id: 'xiaomi',
    label: '小米 MiMo',
    baseURL: 'https://api.xiaomimimo.com/v1',
    defaultModel: 'mimo-v2.5-pro',
    models: ['mimo-v2.5-pro', 'mimo-v2.5-omni', 'mimo-v2-pro', 'mimo-v2-omni'],
    docsURL: 'https://platform.xiaomimimo.com',
    description: '小米 MiMo 开放平台 OpenAI 兼容接口',
    apiKeyHint: '格式 sk-... 或 tp-...'
  },
  {
    id: 'volces_coding',
    label: '火山方舟 Coding Plan',
    baseURL: 'https://ark.cn-beijing.volces.com/api/coding/v3',
    defaultModel: 'ark-code-latest',
    models: [
      'ark-code-latest',
      'doubao-seed-2.0-code',
      'doubao-seed-2.0-pro',
      'doubao-seed-2.0-lite',
      'doubao-seed-code',
      'minimax-m2.5',
      'glm-4.7',
      'deepseek-v3.2',
      'kimi-k2.5'
    ],
    docsURL: 'https://www.volcengine.com/docs/82379',
    description: '火山方舟 Coding Plan 套餐专用地址（普通推理 URL 不会消耗套餐额度）'
  },
  {
    id: 'bailian_coding',
    label: '百炼 Coding Plan',
    baseURL: 'https://coding.dashscope.aliyuncs.com/v1',
    defaultModel: 'qwen3-coder-plus',
    models: ['qwen3-coder-plus', 'qwen3-coder-next', 'qwen3-coder-flash'],
    docsURL: 'https://help.aliyun.com/zh/model-studio/coding-plan',
    description: '阿里百炼 Coding Plan 套餐（API Key 以 sk-sp- 开头，与按量计费不互通）',
    apiKeyHint: '格式 sk-sp-...'
  },
  {
    id: 'custom',
    label: '自定义模型',
    baseURL: '',
    defaultModel: '',
    models: [],
    docsURL: 'https://platform.openai.com/docs/api-reference',
    description: 'OpenAI 兼容协议（任意服务商 / 自建网关 / 转发服务）'
  },
  {
    id: 'ollama',
    label: '本地模型 (Ollama)',
    baseURL: OLLAMA_DEFAULT_BASE_URL,
    defaultModel: '',
    models: [],
    requiresApiKey: false,
    isLocal: true,
    docsURL: 'https://ollama.com',
    description: '本地 Ollama 服务（无需 API Key，需先 ollama serve）'
  }
]

/** @deprecated Use SETTINGS_AI_PROVIDERS for settings UI. Kept for backward compatibility. */
export const AI_PROVIDERS: ProviderConfig[] = SETTINGS_AI_PROVIDERS

export const DEFAULT_AI_PROVIDER: AIProvider = 'deepseek'

export function getProviderConfig(id: AIProvider): ProviderConfig {
  return SETTINGS_AI_PROVIDERS.find((p) => p.id === id) ?? SETTINGS_AI_PROVIDERS[0]
}

export function providerRequiresApiKey(id: AIProvider): boolean {
  if (id === 'ollama' || id === 'custom') return false
  return getProviderConfig(id).requiresApiKey !== false
}

export function isSupportedSettingsProvider(id: AIProvider): boolean {
  return SETTINGS_AI_PROVIDERS.some((item) => item.id === id)
}

export function normalizePersistedProvider(id: AIProvider | undefined): AIProvider {
  if (id && isSupportedSettingsProvider(id)) return id
  return DEFAULT_AI_PROVIDER
}
