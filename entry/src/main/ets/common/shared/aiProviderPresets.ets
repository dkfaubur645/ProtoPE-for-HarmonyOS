import { AIProviderPreset, AIProviderId } from '../../model/AIConfigTypes';

/** spec §11.6 Provider 预设列表 */
export function getAIProviderPresets(): AIProviderPreset[] {
  return [
    new AIProviderPreset('deepseek', 'DeepSeek', 'https://api.deepseek.com/v1', 'deepseek-chat', true),
    new AIProviderPreset('qwen', 'Qwen（百炼按量）', 'https://dashscope.aliyuncs.com/compatible-mode/v1', 'qwen-plus', true),
    new AIProviderPreset('xiaomi', '小米 MiMo', 'https://api.xiaomimimo.com/v1', 'mimo-v2', true),
    new AIProviderPreset(
      'volces_coding',
      '火山方舟 Coding Plan',
      'https://ark.cn-beijing.volces.com/api/coding/v3',
      'doubao-seed-code',
      true
    ),
    new AIProviderPreset(
      'bailian_coding',
      '百炼 Coding Plan',
      'https://coding.dashscope.aliyuncs.com/v1',
      'qwen3-coder-plus',
      true
    ),
    new AIProviderPreset('custom', '自定义 OpenAI 兼容', '', 'gpt-4o-mini', true)
  ];
}

export function findProviderPreset(providerId: AIProviderId): AIProviderPreset | null {
  const presets = getAIProviderPresets();
  for (let i = 0; i < presets.length; i++) {
    if (presets[i].id === providerId) {
      return presets[i];
    }
  }
  return null;
}

export function getProviderSelectOptions(): SelectOption[] {
  const presets = getAIProviderPresets();
  const options: SelectOption[] = [];
  for (let i = 0; i < presets.length; i++) {
    options.push({ value: presets[i].label });
  }
  return options;
}

export function providerIdFromSelectIndex(index: number): AIProviderId {
  const presets = getAIProviderPresets();
  if (index >= 0 && index < presets.length) {
    return presets[index].id;
  }
  return 'deepseek';
}

export function selectIndexFromProviderId(providerId: AIProviderId): number {
  const presets = getAIProviderPresets();
  for (let i = 0; i < presets.length; i++) {
    if (presets[i].id === providerId) {
      return i;
    }
  }
  return 0;
}
