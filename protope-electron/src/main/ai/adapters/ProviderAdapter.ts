import type { LLMMessage } from '@shared/types/ai'

export interface StreamChunk {
  content?: string
  thinking?: string
  done: boolean
}

export interface ChatResult {
  content: string
}

export interface ProviderAdapter {
  streamChat(
    messages: LLMMessage[],
    options: {
      apiKey?: string
      model: string
      signal: AbortSignal
    }
  ): AsyncGenerator<StreamChunk>

  /** Non-streaming chat — returns the full response content. */
  chat(
    messages: LLMMessage[],
    options: {
      apiKey?: string
      model: string
      signal: AbortSignal
    }
  ): Promise<ChatResult>
}
