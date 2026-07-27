import type { ChatStreamRequest, LLMMessage } from '@shared/types/ai'
import { ThinkingStreamParser } from '@shared/ai/thinkingParser'
import { contextMemory } from './memory/ContextMemory'
import { getProviderAdapter } from './providerRegistry'

export interface StreamPart {
  content?: string
  thinking?: string
}

export class AIService {
  async *streamChat(
    request: ChatStreamRequest,
    signal: AbortSignal
  ): AsyncGenerator<StreamPart> {
    if (!request.apiKey?.trim() && request.provider !== 'ollama' && request.provider !== 'custom') {
      throw new Error('API Key 未配置，请在设置中填写')
    }

    if (request.provider === 'ollama' && !request.model?.trim()) {
      throw new Error('本地模型名称未配置，请在设置中填写')
    }

    const messages = contextMemory.buildMessages(request)
    const adapter = getProviderAdapter(request.provider, request.baseURL)
    const parser = new ThinkingStreamParser()
    let lastThinkingLength = 0
    let lastContentLength = 0
    let apiThinkingSeen = false

    for await (const chunk of adapter.streamChat(messages, {
      apiKey: request.apiKey,
      model: request.model,
      signal
    })) {
      if (chunk.thinking) {
        apiThinkingSeen = true
        yield { thinking: chunk.thinking }
      }

      if (chunk.content) {
        const split = parser.push(chunk.content)
        const thinkingDelta = split.thinking.slice(lastThinkingLength)
        const contentDelta = split.content.slice(lastContentLength)
        lastThinkingLength = split.thinking.length
        lastContentLength = split.content.length

        if (thinkingDelta && !apiThinkingSeen) yield { thinking: thinkingDelta }
        if (contentDelta) yield { content: contentDelta }
      }

      if (chunk.done) break
    }
  }

  /** Non-streaming chat — returns the full response content. */
  async chat(
    messages: LLMMessage[],
    options: {
      provider: string
      model: string
      apiKey: string
      baseURL?: string
      signal?: AbortSignal
    }
  ): Promise<string> {
    const adapter = getProviderAdapter(options.provider as never, options.baseURL)
    const result = await adapter.chat(messages, {
      apiKey: options.apiKey,
      model: options.model,
      signal: options.signal ?? new AbortController().signal
    })
    return result.content
  }
}

export const aiService = new AIService()
