import type { WebSearchProviderId } from '@shared/types/webSearch'

export interface WebSearchProviderGuide {
  id: WebSearchProviderId
  label: string
  recommended?: boolean
  tagline: string
  registerUrl: string
  docsUrl: string
  pricingNote: string
  steps: string[]
  apiKeyHint: string
}

export const WEB_SEARCH_PROVIDERS: WebSearchProviderGuide[] = [
  {
    id: 'bocha',
    label: '博查 Bocha',
    recommended: true,
    tagline: '国内 AI 联网搜索，无需翻墙，DeepSeek 等常用',
    registerUrl: 'https://open.bochaai.com/',
    docsUrl: 'https://open.bochaai.com/',
    pricingNote: '按量计费，具体价格以博查开放平台为准。',
    steps: [
      '打开 open.bochaai.com，使用微信扫码登录',
      '在控制台创建 API Key',
      '将 Key 粘贴到下方「API Key」输入框',
      '点击「测试连接」验证配置'
    ],
    apiKeyHint: '在博查开放平台控制台复制 API Key'
  },
  {
    id: 'metaso',
    label: '秘塔 Metaso',
    tagline: '多模态搜索与问答，国内可直接访问',
    registerUrl: 'https://metaso.cn/',
    docsUrl: 'https://metaso.cn/search-api/playground',
    pricingNote: '通常有免费试用额度，超出后按次计费，以秘塔官网为准。',
    steps: [
      '访问 metaso.cn 注册并登录',
      '在官网「API」页面获取 API Key',
      '将 Key 粘贴到下方「API Key」输入框',
      '点击「测试连接」验证配置'
    ],
    apiKeyHint: '在秘塔 AI 搜索官网 API 页面获取 Key'
  }
]

export const DEFAULT_WEB_SEARCH_PROVIDER: WebSearchProviderId = 'bocha'

export const WEB_SEARCH_RESULT_COUNT_MIN = 3
export const WEB_SEARCH_RESULT_COUNT_MAX = 10
export const WEB_SEARCH_RESULT_COUNT_DEFAULT = 5

export function getWebSearchProviderGuide(id: WebSearchProviderId): WebSearchProviderGuide {
  return WEB_SEARCH_PROVIDERS.find((item) => item.id === id) ?? WEB_SEARCH_PROVIDERS[0]
}
