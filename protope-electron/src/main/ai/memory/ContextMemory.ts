import type { AttachedFileContent, ChatStreamRequest, AIProvider } from '@shared/types/ai'
import { assembleLLMMessages, summarizeHistory, getSystemPromptForProvider } from '@shared/ai/prompts'
import { getModelProfile } from '@shared/ai/modelProfiles'
import { buildExpertCapabilityPrompt } from '@shared/ai/expertCapabilityRouter'
import {
  assembleExpertLLMMessages,
  summarizeExpertHistory,
  EXPERT_BASE_PROMPT
} from '@shared/ai/expertPrompts'

const MAX_HISTORY = 30

/**
 * 根据模型 context window 推算项目文件可用字符预算。
 * 1 token ≈ 4 字符（保守），扣除 system prompt / history / response 自留 1/3
 */
function computeContextBudget(provider: AIProvider, model: string): number {
  const profile = getModelProfile(provider, model)
  const approxChars = profile.contextWindow * 4
  const reserved = Math.floor(approxChars / 3)
  return Math.max(8_000, Math.min(120_000, approxChars - reserved))
}

export class ContextMemory {
  buildMessages(request: ChatStreamRequest) {
    if (request.chatMode === 'expert') {
      const memorySummary =
        request.history.length > MAX_HISTORY
          ? summarizeExpertHistory(request.history)
          : undefined

      return assembleExpertLLMMessages({
        systemPrompt: request.systemPromptOverride || EXPERT_BASE_PROMPT,
        history: request.history.slice(-MAX_HISTORY),
        userMessage: request.userMessage,
        memorySummary
      })
    }

    const memorySummary =
      request.history.length > MAX_HISTORY
        ? summarizeHistory(request.history)
        : undefined

    const baseSystemPrompt = getSystemPromptForProvider(request.provider, request.model)
    const capabilityPrompt = buildExpertCapabilityPrompt(request.generationExpertCapability)
    const templateStylePrompt = request.templateStyleSummary
      ? `【模板设计风格约束】\n当前项目基于模板创建。后续生成、修改或新增页面时，必须尽量保持以下 UI 与交互风格一致：\n${request.templateStyleSummary}`
      : ''
    const systemPrompt = [baseSystemPrompt, capabilityPrompt, templateStylePrompt]
      .filter(Boolean)
      .join('\n\n')

    return assembleLLMMessages({
      history: request.history.slice(-MAX_HISTORY),
      userMessage: request.userMessage,
      attachedFiles: request.attachedFiles,
      projectFiles: request.projectFiles,
      currentPreviewPath: request.currentPreviewPath,
      memorySummary,
      systemPrompt,
      contextBudget: computeContextBudget(request.provider, request.model)
    })
  }

  appendToHistory(
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    userMessage: string,
    assistantMessage: string,
    attachedFiles: AttachedFileContent[]
  ) {
    const fileNote =
      attachedFiles.length > 0
        ? `\n[Attached: ${attachedFiles.map((f) => f.name).join(', ')}]`
        : ''

    return [
      ...history,
      { role: 'user' as const, content: userMessage + fileNote },
      { role: 'assistant' as const, content: assistantMessage }
    ].slice(-MAX_HISTORY)
  }
}

export const contextMemory = new ContextMemory()
