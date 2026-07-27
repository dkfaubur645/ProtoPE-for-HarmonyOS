import type { ChatMessage, AIProvider } from '@shared/types/ai'

export interface ExpertProfile {
  id: string
  name: string
  prompt: string
  createdAt: number
  updatedAt: number
}

export interface ExpertConversation {
  id: string
  title: string
  expertId: string | null
  modelProvider?: AIProvider | null
  modelId?: string | null
  modelEntryId?: string | null
  pinned: boolean
  pinnedAt?: number
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
}

export interface PersistedExpertConversations {
  version: 1
  conversations: ExpertConversation[]
}
