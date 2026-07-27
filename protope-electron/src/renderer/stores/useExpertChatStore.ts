import { create } from 'zustand'
import type { AIProvider, ChatMessage } from '@shared/types/ai'
import type { ExpertConversation } from '@shared/types/expert'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'

function sortConversations(conversations: ExpertConversation[]): ExpertConversation[] {
  return [...conversations].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    if (a.pinned && b.pinned) {
      return (b.pinnedAt ?? b.updatedAt) - (a.pinnedAt ?? a.updatedAt)
    }
    return b.updatedAt - a.updatedAt
  })
}

interface ExpertChatState {
  conversations: ExpertConversation[]
  activeConversationId: string | null
  pendingExpertId: string | null
  input: string
  quotedText: string | null
  pendingModelProvider: AIProvider | null
  pendingModelId: string | null
  pendingModelEntryId: string | null
  isStreaming: boolean
  currentRequestId: string | null
  webSearchEnabled: boolean
  hydrated: boolean

  hydrateConversations: (conversations: ExpertConversation[]) => void
  setActiveConversationId: (id: string | null) => void
  setPendingExpertId: (id: string | null) => void
  setInput: (input: string) => void
  setQuotedText: (text: string | null) => void
  clearQuote: () => void
  clearInput: () => void
  setStreaming: (streaming: boolean, requestId?: string | null) => void
  setWebSearchEnabled: (enabled: boolean) => void

  getActiveConversation: () => ExpertConversation | undefined
  getActiveMessages: () => ChatMessage[]

  createConversation: (conversation: ExpertConversation) => void
  updateConversation: (id: string, patch: Partial<ExpertConversation>) => void
  deleteConversation: (id: string) => void
  pinConversation: (id: string, pinned: boolean) => void
  setConversationExpert: (id: string | null, expertId: string | null) => void
  setConversationModel: (entryId: string) => void
  getSelectedModelSelection: () => { entryId: string } | { provider: AIProvider; modelId: string } | null

  addMessageToActive: (message: ChatMessage) => void
  insertMessageBeforeActive: (beforeMessageId: string, message: ChatMessage) => void
  updateActiveMessage: (messageId: string, content: string, isStreaming?: boolean) => void
  patchActiveMessage: (messageId: string, patch: Partial<ChatMessage>) => void
  removeMessagePair: (conversationId: string, assistantMessageId: string) => void
}

export const useExpertChatStore = create<ExpertChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  pendingExpertId: null,
  input: '',
  quotedText: null,
  pendingModelProvider: null,
  pendingModelId: null,
  pendingModelEntryId: null,
  isStreaming: false,
  currentRequestId: null,
  webSearchEnabled: false,
  hydrated: false,

  hydrateConversations: (conversations) =>
    set({ conversations: sortConversations(conversations), hydrated: true }),

  setActiveConversationId: (id) => {
    const conversation = id ? get().conversations.find((item) => item.id === id) : undefined
    set({
      activeConversationId: id,
      pendingExpertId: conversation?.expertId ?? null
    })
  },

  setPendingExpertId: (id) => set({ pendingExpertId: id }),

  setInput: (input) => set({ input }),

  setQuotedText: (text) => set({ quotedText: text }),

  clearQuote: () => set({ quotedText: null }),

  clearInput: () => set({ input: '', quotedText: null }),

  setStreaming: (streaming, requestId = null) =>
    set({ isStreaming: streaming, currentRequestId: requestId }),

  setWebSearchEnabled: (enabled) => set({ webSearchEnabled: enabled }),

  getActiveConversation: () => {
    const { activeConversationId, conversations } = get()
    if (!activeConversationId) return undefined
    return conversations.find((item) => item.id === activeConversationId)
  },

  getActiveMessages: () => get().getActiveConversation()?.messages ?? [],

  createConversation: (conversation) =>
    set((s) => ({
      conversations: sortConversations([conversation, ...s.conversations]),
      activeConversationId: conversation.id,
      pendingExpertId: conversation.expertId
    })),

  updateConversation: (id, patch) =>
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item
        )
      )
    })),

  deleteConversation: (id) =>
    set((s) => {
      const nextConversations = s.conversations.filter((item) => item.id !== id)
      const wasActive = s.activeConversationId === id
      const nextActive = wasActive ? null : s.activeConversationId
      const nextConversation = nextActive
        ? nextConversations.find((item) => item.id === nextActive)
        : undefined
      return {
        conversations: sortConversations(nextConversations),
        activeConversationId: nextActive,
        pendingExpertId: wasActive ? null : (nextConversation?.expertId ?? s.pendingExpertId)
      }
    }),

  pinConversation: (id, pinned) =>
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) =>
          item.id === id
            ? {
                ...item,
                pinned,
                pinnedAt: pinned ? Date.now() : undefined,
                updatedAt: Date.now()
              }
            : item
        )
      )
    })),

  setConversationExpert: (id, expertId) => {
    if (id) {
      get().updateConversation(id, { expertId })
      if (get().activeConversationId === id) {
        set({ pendingExpertId: expertId })
      }
      return
    }
    set({ pendingExpertId: expertId })
  },

  setConversationModel: (entryId) => {
    const entry = useAIConfigStore.getState().getEntryById(entryId)
    const patch: Partial<ExpertConversation> = { modelEntryId: entryId }
    if (entry) {
      patch.modelProvider = entry.template
      patch.modelId = entry.modelId
    }

    const { activeConversationId } = get()
    if (activeConversationId) {
      get().updateConversation(activeConversationId, patch)
      return
    }
    set({
      pendingModelEntryId: entryId,
      pendingModelProvider: patch.modelProvider ?? null,
      pendingModelId: patch.modelId ?? null
    })
  },

  getSelectedModelSelection: () => {
    const conversation = get().getActiveConversation()
    if (conversation?.modelEntryId) {
      return { entryId: conversation.modelEntryId }
    }
    if (conversation?.modelProvider && conversation.modelId) {
      return {
        provider: conversation.modelProvider,
        modelId: conversation.modelId
      }
    }

    const { pendingModelEntryId, pendingModelProvider, pendingModelId } = get()
    if (pendingModelEntryId) {
      return { entryId: pendingModelEntryId }
    }
    if (pendingModelProvider && pendingModelId) {
      return {
        provider: pendingModelProvider,
        modelId: pendingModelId
      }
    }

    return null
  },

  addMessageToActive: (message) => {
    const { activeConversationId } = get()
    if (!activeConversationId) return
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) =>
          item.id === activeConversationId
            ? {
                ...item,
                messages: [...item.messages, message],
                updatedAt: Date.now()
              }
            : item
        )
      )
    }))
  },

  insertMessageBeforeActive: (beforeMessageId, message) => {
    const { activeConversationId } = get()
    if (!activeConversationId) return
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) => {
          if (item.id !== activeConversationId) return item
          const index = item.messages.findIndex((entry) => entry.id === beforeMessageId)
          if (index < 0) {
            return {
              ...item,
              messages: [...item.messages, message],
              updatedAt: Date.now()
            }
          }
          const nextMessages = [...item.messages]
          nextMessages.splice(index, 0, message)
          return {
            ...item,
            messages: nextMessages,
            updatedAt: Date.now()
          }
        })
      )
    }))
  },

  updateActiveMessage: (messageId, content, isStreaming = false) => {
    const { activeConversationId } = get()
    if (!activeConversationId) return
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) =>
          item.id === activeConversationId
            ? {
                ...item,
                messages: item.messages.map((message) =>
                  message.id === messageId
                    ? { ...message, content, isStreaming }
                    : message
                ),
                updatedAt: Date.now()
              }
            : item
        )
      )
    }))
  },

  patchActiveMessage: (messageId, patch) => {
    const { activeConversationId } = get()
    if (!activeConversationId) return
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) =>
          item.id === activeConversationId
            ? {
                ...item,
                messages: item.messages.map((message) =>
                  message.id === messageId ? { ...message, ...patch } : message
                ),
                updatedAt: Date.now()
              }
            : item
        )
      )
    }))
  },

  removeMessagePair: (conversationId, assistantMessageId) => {
    set((s) => ({
      conversations: sortConversations(
        s.conversations.map((item) => {
          if (item.id !== conversationId) return item

          const assistantIndex = item.messages.findIndex(
            (message) => message.id === assistantMessageId
          )
          if (assistantIndex < 0) return item

          let userIndex = -1
          for (let index = assistantIndex - 1; index >= 0; index--) {
            const message = item.messages[index]
            if (
              message.role === 'user' &&
              message.kind !== 'step' &&
              message.kind !== 'thinking'
            ) {
              userIndex = index
              break
            }
          }

          const removeIds = new Set<string>([assistantMessageId])
          if (userIndex >= 0) {
            removeIds.add(item.messages[userIndex].id)
            for (let index = userIndex + 1; index < assistantIndex; index++) {
              const message = item.messages[index]
              if (message.kind === 'thinking') {
                removeIds.add(message.id)
              }
            }
          }

          return {
            ...item,
            messages: item.messages.filter((message) => !removeIds.has(message.id)),
            updatedAt: Date.now()
          }
        })
      )
    }))
  }
}))

export function getSortedConversations(
  conversations: ExpertConversation[]
): ExpertConversation[] {
  return sortConversations(conversations)
}
