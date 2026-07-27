import type { ProviderAdapter, StreamChunk, ChatResult } from './ProviderAdapter'
import type { LLMMessage } from '@shared/types/ai'

interface OpenAIStreamOptions {
  apiKey?: string
  model: string
  signal: AbortSignal
}

/** OpenAI-compatible streaming adapter (OpenAI / DeepSeek / Qwen / MiniMax / 小米) */
export class OpenAICompatibleAdapter implements ProviderAdapter {
  constructor(private baseURL: string) {}

  async chat(
    messages: LLMMessage[],
    options: OpenAIStreamOptions
  ): Promise<ChatResult> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const key = options.apiKey?.trim()
    if (key) {
      headers.Authorization = `Bearer ${key}`
    }

    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        temperature: 0.7
      }),
      signal: options.signal
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`API ${response.status}: ${errText.slice(0, 300)}`)
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content ?? ''
    return { content }
  }

  async *streamChat(
    messages: LLMMessage[],
    options: OpenAIStreamOptions
  ): AsyncGenerator<StreamChunk> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const key = options.apiKey?.trim()
    if (key) {
      headers.Authorization = `Bearer ${key}`
    }

    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: true,
        temperature: 0.7
      }),
      signal: options.signal
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`API ${response.status}: ${errText.slice(0, 300)}`)
    }

    if (!response.body) {
      throw new Error('No response body from API')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue

          const data = trimmed.slice(5).trim()
          if (data === '[DONE]') {
            yield { done: true }
            return
          }

          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{
                delta?: {
                  content?: string
                  reasoning_content?: string
                  reasoning?: string
                }
                finish_reason?: string
              }>
            }
            const delta = parsed.choices?.[0]?.delta
            const content = delta?.content ?? ''
            const thinking = delta?.reasoning_content ?? delta?.reasoning ?? ''
            const finished = parsed.choices?.[0]?.finish_reason === 'stop'

            if (thinking) yield { thinking, done: false }
            if (content) yield { content, done: false }
            if (finished) yield { done: true }
          } catch {
            // skip malformed SSE line
          }
        }
      }

      yield { done: true }
    } finally {
      reader.releaseLock()
    }
  }
}

export function createAdapter(baseURL: string): ProviderAdapter {
  return new OpenAICompatibleAdapter(baseURL)
}
