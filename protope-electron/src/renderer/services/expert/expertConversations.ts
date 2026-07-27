import type { ChatMessage, ChatSearchSource } from '@shared/types/ai'
import type { ExpertConversation, PersistedExpertConversations } from '@shared/types/expert'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'

function isValidSearchSource(value: unknown): value is ChatSearchSource {
  if (!value || typeof value !== 'object') return false
  const item = value as ChatSearchSource
  return (
    typeof item.title === 'string' &&
    typeof item.url === 'string' &&
    typeof item.snippet === 'string'
  )
}

function normalizeSearchSources(value: unknown): ChatSearchSource[] | undefined {
  if (!Array.isArray(value)) return undefined
  const sources = value.filter(isValidSearchSource)
  return sources.length > 0 ? sources : undefined
}

function isValidChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as ChatMessage
  return (
    typeof message.id === 'string' &&
    (message.role === 'system' || message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    typeof message.timestamp === 'number'
  )
}

function normalizeConversation(value: unknown): ExpertConversation | null {
  if (!value || typeof value !== 'object') return null
  const item = value as ExpertConversation
  if (typeof item.id !== 'string' || typeof item.title !== 'string') return null

  return {
    id: item.id,
    title: item.title,
    expertId: typeof item.expertId === 'string' ? item.expertId : null,
    pinned: Boolean(item.pinned),
    pinnedAt: typeof item.pinnedAt === 'number' ? item.pinnedAt : undefined,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    messages: Array.isArray(item.messages)
      ? item.messages
          .filter(isValidChatMessage)
          .filter((message) => !message.isStreaming)
          .map((message) => ({
            ...message,
            isStreaming: false,
            searchSources: normalizeSearchSources(message.searchSources)
          }))
      : []
  }
}

function sanitizeConversations(conversations: ExpertConversation[]): ExpertConversation[] {
  return conversations.map((item) => ({
    ...item,
    messages: item.messages
      .filter(isValidChatMessage)
      .filter((message) => !message.isStreaming)
      .map((message) => ({
        ...message,
        isStreaming: false,
        searchSources: normalizeSearchSources(message.searchSources)
      }))
  }))
}

export async function loadExpertConversations(
  ipc: IPCClient
): Promise<ExpertConversation[]> {
  const result = await ipc.loadExpertConversations()
  if (!result.success || !result.data) return []

  return (result.data.conversations ?? [])
    .map(normalizeConversation)
    .filter((item): item is ExpertConversation => item !== null)
}

export async function saveExpertConversations(
  ipc: IPCClient,
  conversations: ExpertConversation[]
): Promise<void> {
  const payload: PersistedExpertConversations = {
    version: 1,
    conversations: sanitizeConversations(conversations)
  }
  await ipc.saveExpertConversations(payload)
}

export async function restoreExpertConversations(ipc: IPCClient): Promise<ExpertConversation[]> {
  const conversations = await loadExpertConversations(ipc)
  useExpertChatStore.getState().hydrateConversations(conversations)
  return conversations
}

export function getPersistedConversationsSnapshot(): ExpertConversation[] {
  return useExpertChatStore.getState().conversations
}
