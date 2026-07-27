import type { ProtoPEAPI } from '@shared/types/api'
import type { ChatStreamRequest, StreamChunkEvent, StreamEndEvent, StreamErrorEvent } from '@shared/types/ai'

export class AIClient {
  private chunkHandlers = new Set<(e: StreamChunkEvent) => void>()
  private endHandlers = new Set<(e: StreamEndEvent) => void>()
  private errorHandlers = new Set<(e: StreamErrorEvent) => void>()
  private unsubscribers: Array<() => void> = []

  constructor(private api: ProtoPEAPI) {
    this.unsubscribers.push(
      api.onStreamChunk((e) => this.chunkHandlers.forEach((h) => h(e))),
      api.onStreamEnd((e) => this.endHandlers.forEach((h) => h(e))),
      api.onStreamError((e) => this.errorHandlers.forEach((h) => h(e)))
    )
  }

  startChat(request: ChatStreamRequest): Promise<void> {
    return this.api.startChat(request)
  }

  abortChat(requestId: string): void {
    this.api.abortChat(requestId)
  }

  onChunk(handler: (e: StreamChunkEvent) => void): () => void {
    this.chunkHandlers.add(handler)
    return () => this.chunkHandlers.delete(handler)
  }

  onEnd(handler: (e: StreamEndEvent) => void): () => void {
    this.endHandlers.add(handler)
    return () => this.endHandlers.delete(handler)
  }

  onError(handler: (e: StreamErrorEvent) => void): () => void {
    this.errorHandlers.add(handler)
    return () => this.errorHandlers.delete(handler)
  }

  destroy(): void {
    this.unsubscribers.forEach((u) => u())
    this.chunkHandlers.clear()
    this.endHandlers.clear()
    this.errorHandlers.clear()
  }
}

let clientInstance: AIClient | null = null

export function getAIClient(api: ProtoPEAPI): AIClient {
  if (!clientInstance) clientInstance = new AIClient(api)
  return clientInstance
}
