import type { AIProvider } from '@shared/types/ai'

/**
 * 模型档位 — 决定使用什么 system prompt。
 *
 * - **standard**: 完整版指令模型（DeepSeek-V3、Qwen-Max、GPT-4 类）
 * - **reasoning**: 推理模型（DeepSeek-R1、QwQ、o1 系列），不要给太长的示例 prompt
 *   避免推理时把所有示例都"展开"一遍浪费 token
 * - **compact**: 本地小模型 / context window 小的模型，需要极简 prompt
 */
export type ModelProfileTier = 'standard' | 'reasoning' | 'compact'

export interface ModelProfile {
  tier: ModelProfileTier
  /** 该模型预估的上下文窗口（用于 token 预算决策，后续 Patch 5 使用）。 */
  contextWindow: number
  /** 是否需要明确告诉模型"用 XML 输出"（小模型容易忘记）。 */
  emphasizeFormat: boolean
  /** 是否启用图表 prompt section（小模型容易写错图表语法，关闭可减少混乱）。 */
  includeChartSection: boolean
  /** 描述（用于调试日志）。 */
  description: string
}

const DEFAULT_PROFILE: ModelProfile = {
  tier: 'standard',
  contextWindow: 32_000,
  emphasizeFormat: false,
  includeChartSection: true,
  description: 'standard instruction-tuned model'
}

const REASONING_PATTERNS: RegExp[] = [
  /\br1\b/i,
  /reasoner/i,
  /\bqwq\b/i,
  /o1[-_]?(mini|preview)?/i,
  /deepseek[-_]?r\d/i,
  /thinking/i
]

/** 从形如 "llama3:8b" / "qwen2.5:14b" / "deepseek-coder:6.7b" 提取参数量（B）。 */
function extractOllamaParamSize(model: string): number | null {
  const match = model.match(/[:\-_](\d+(?:\.\d+)?)\s*b\b/i)
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? value : null
}

/**
 * 根据 provider + model 返回应使用的模型档位配置。
 */
export function getModelProfile(provider: AIProvider, model: string): ModelProfile {
  const normalized = model.toLowerCase().trim()

  if (REASONING_PATTERNS.some((re) => re.test(normalized))) {
    return {
      tier: 'reasoning',
      contextWindow: provider === 'ollama' ? 8_000 : 64_000,
      emphasizeFormat: true,
      includeChartSection: false,
      description: `reasoning model (${model})`
    }
  }

  if (provider === 'ollama') {
    const paramB = extractOllamaParamSize(model)
    if (paramB !== null && paramB < 14) {
      return {
        tier: 'compact',
        contextWindow: 4_000,
        emphasizeFormat: true,
        includeChartSection: false,
        description: `local small model ~${paramB}B (${model})`
      }
    }
    return {
      tier: 'standard',
      contextWindow: 8_000,
      emphasizeFormat: true,
      includeChartSection: true,
      description: `local model (${model})`
    }
  }

  if (provider === 'deepseek') {
    return {
      ...DEFAULT_PROFILE,
      contextWindow: 64_000,
      description: `deepseek (${model})`
    }
  }

  if (provider === 'qwen' || provider === 'bailian_coding') {
    return {
      ...DEFAULT_PROFILE,
      contextWindow: 128_000,
      description: `qwen (${model})`
    }
  }

  if (provider === 'volces_coding') {
    return {
      ...DEFAULT_PROFILE,
      contextWindow: 128_000,
      description: `volces coding plan (${model})`
    }
  }

  if (provider === 'xiaomi') {
    return {
      ...DEFAULT_PROFILE,
      contextWindow: 128_000,
      description: `xiaomi mimo (${model})`
    }
  }

  return { ...DEFAULT_PROFILE, description: `${provider} (${model || 'default'})` }
}
