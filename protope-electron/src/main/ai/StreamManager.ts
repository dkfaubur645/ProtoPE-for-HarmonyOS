export class StreamManager {
  private controllers = new Map<string, AbortController>()

  create(requestId: string): AbortController {
    this.abort(requestId)
    const controller = new AbortController()
    this.controllers.set(requestId, controller)
    return controller
  }

  abort(requestId: string): void {
    const controller = this.controllers.get(requestId)
    if (controller) {
      controller.abort()
      this.controllers.delete(requestId)
    }
  }

  remove(requestId: string): void {
    this.controllers.delete(requestId)
  }

  has(requestId: string): boolean {
    return this.controllers.has(requestId)
  }
}

export const streamManager = new StreamManager()
