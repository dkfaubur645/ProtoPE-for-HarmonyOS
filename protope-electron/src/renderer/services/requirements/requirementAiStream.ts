import { getAIClient } from '@renderer/services/ai/AIClient'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { randomUUID } from '@renderer/utils/id'
import {
  buildRequirementAiUserMessage,
  extractMarkdownFromAiResponse,
  REQUIREMENT_FORMAT_SYSTEM_PROMPT,
  REQUIREMENT_POLISH_SYSTEM_PROMPT
} from '@shared/requirements/requirementAiPrompts'

export type RequirementAiAction = 'polish' | 'format'

function getAiConfig() {
  const { provider, model, getApiKey, getBaseURL } = useAIConfigStore.getState()
  const apiKey = getApiKey()
  if (!apiKey) {
    throw new Error('请先在设置中配置 AI 模型与 API Key')
  }
  return { provider, model, apiKey, baseURL: getBaseURL() }
}

export async function runRequirementAiAction(
  action: RequirementAiAction,
  name: string,
  description: string,
  onProgress?: (partial: string) => void
): Promise<string> {
  const { provider, model, apiKey, baseURL } = getAiConfig()
  const requestId = randomUUID()
  const client = getAIClient(window.protope)
  const systemPromptOverride =
    action === 'polish' ? REQUIREMENT_POLISH_SYSTEM_PROMPT : REQUIREMENT_FORMAT_SYSTEM_PROMPT

  return new Promise((resolve, reject) => {
    let accumulated = ''

    const offChunk = client.onChunk((event) => {
      if (event.requestId !== requestId) return
      if (event.content) {
        accumulated += event.content
        onProgress?.(extractMarkdownFromAiResponse(accumulated))
      }
    })

    const offEnd = client.onEnd((event) => {
      if (event.requestId !== requestId) return
      cleanup()
      resolve(extractMarkdownFromAiResponse(event.fullContent || accumulated))
    })

    const offErr = client.onError((event) => {
      if (event.requestId !== requestId) return
      cleanup()
      reject(new Error(event.error || 'AI 处理失败'))
    })

    const cleanup = () => {
      offChunk()
      offEnd()
      offErr()
    }

    void client
      .startChat({
        requestId,
        provider,
        model,
        apiKey,
        baseURL,
        userMessage: buildRequirementAiUserMessage(name, description),
        history: [],
        attachedFiles: [],
        chatMode: 'expert',
        systemPromptOverride
      })
      .catch((error) => {
        cleanup()
        reject(error instanceof Error ? error : new Error('AI 请求失败'))
      })
  })
}

export function abortRequirementAi(requestId: string): void {
  getAIClient(window.protope).abortChat(requestId)
}
