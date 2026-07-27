import { promises as fs } from 'fs'
import path from 'path'
import type { PersistedExpertConversations } from '@shared/types/expert'
import { EXPERT_CHAT_DIR, EXPERT_CONVERSATIONS_FILENAME } from '@shared/constants'

const HISTORY_VERSION = 1

export class ExpertChatService {
  private conversationsPath: string

  constructor(userDataPath: string) {
    this.conversationsPath = path.join(
      userDataPath,
      EXPERT_CHAT_DIR,
      EXPERT_CONVERSATIONS_FILENAME
    )
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(path.dirname(this.conversationsPath), { recursive: true })
  }

  async loadConversations(): Promise<PersistedExpertConversations> {
    try {
      const content = await fs.readFile(this.conversationsPath, 'utf-8')
      const parsed = JSON.parse(content) as PersistedExpertConversations
      if (!parsed || !Array.isArray(parsed.conversations)) {
        return { version: HISTORY_VERSION, conversations: [] }
      }
      return parsed
    } catch {
      return { version: HISTORY_VERSION, conversations: [] }
    }
  }

  async saveConversations(data: PersistedExpertConversations): Promise<void> {
    await this.ensureDir()
    const payload: PersistedExpertConversations = {
      version: HISTORY_VERSION,
      conversations: data.conversations
    }
    await fs.writeFile(this.conversationsPath, JSON.stringify(payload, null, 2), 'utf-8')
  }
}

let expertChatServiceInstance: ExpertChatService | null = null

export function initExpertChatService(userDataPath: string): ExpertChatService {
  expertChatServiceInstance = new ExpertChatService(userDataPath)
  return expertChatServiceInstance
}

export function getExpertChatService(): ExpertChatService {
  if (!expertChatServiceInstance) {
    throw new Error('ExpertChatService not initialized')
  }
  return expertChatServiceInstance
}
