import { create } from 'zustand'
import type {
  AttachedFileTag,
  ChatMessage,
  GenerationTaskItem,
  PlanConfirmStatus,
  StepStatus
} from '@shared/types/ai'

interface ChatState {
  messages: ChatMessage[]
  historyProjectPath: string | null
  input: string
  attachedFiles: AttachedFileTag[]
  isStreaming: boolean
  currentRequestId: string | null
  streamBuffer: string
  lastWrittenContents: Record<string, string>

  addMessage: (message: ChatMessage) => void
  addMessageAfter: (referenceId: string, message: ChatMessage) => void
  updateMessage: (id: string, content: string, isStreaming?: boolean) => void
  updateStepMessage: (
    id: string,
    patch: Partial<{ label: string; detail: string; status: StepStatus }>
  ) => void
  updateTaskListMessage: (
    id: string,
    patch: Partial<{ label: string; items: GenerationTaskItem[] }>
  ) => void
  updatePlanConfirmStatus: (id: string, status: PlanConfirmStatus) => void
  setInput: (input: string) => void
  addAttachedFile: (file: AttachedFileTag) => void
  removeAttachedFile: (id: string) => void
  removeLastAttachedFile: () => void
  clearInput: () => void
  setStreaming: (streaming: boolean, requestId?: string | null) => void
  appendStreamBuffer: (chunk: string) => void
  setStreamBuffer: (buffer: string) => void
  resetStreamBuffer: () => void
  setLastWrittenContent: (path: string, content: string) => void
  getChangedStreamingFiles: (files: Array<{ path: string; content: string }>) => Array<{ path: string; content: string }>
  clearMessages: () => void
  hydrateMessages: (messages: ChatMessage[]) => void
  hydrateProjectMessages: (projectPath: string, messages: ChatMessage[]) => void
  clearProjectHistory: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  historyProjectPath: null,
  input: '',
  attachedFiles: [],
  isStreaming: false,
  currentRequestId: null,
  streamBuffer: '',
  lastWrittenContents: {},

  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),

  addMessageAfter: (referenceId, message) =>
    set((s) => {
      const index = s.messages.findIndex((item) => item.id === referenceId)
      if (index < 0) {
        return { messages: [...s.messages, message] }
      }
      const next = [...s.messages]
      next.splice(index + 1, 0, message)
      return { messages: next }
    }),

  updateMessage: (id, content, isStreaming = false) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, content, isStreaming } : m
      )
    })),

  updateStepMessage: (id, patch) =>
    set((s) => ({
      messages: s.messages.map((m) => {
        if (m.id !== id || m.kind !== 'step' || !m.step) return m
        return {
          ...m,
          step: {
            ...m.step,
            ...patch
          }
        }
      })
    })),

  updateTaskListMessage: (id, patch) =>
    set((s) => ({
      messages: s.messages.map((m) => {
        if (m.id !== id || m.kind !== 'tasks' || !m.taskList) return m
        return {
          ...m,
          taskList: {
            ...m.taskList,
            ...patch
          }
        }
      })
    })),

  updatePlanConfirmStatus: (id, status) =>
    set((s) => ({
      messages: s.messages.map((m) => {
        if (m.id !== id || m.kind !== 'plan-confirm' || !m.planConfirm) return m
        return {
          ...m,
          planConfirm: { ...m.planConfirm, status }
        }
      })
    })),


  setInput: (input) => set({ input }),

  addAttachedFile: (file) =>
    set((s) => {
      if (s.attachedFiles.some((item) => item.path === file.path)) return s
      return { attachedFiles: [...s.attachedFiles, file] }
    }),

  removeAttachedFile: (id) =>
    set((s) => ({ attachedFiles: s.attachedFiles.filter((item) => item.id !== id) })),

  removeLastAttachedFile: () =>
    set((s) => ({ attachedFiles: s.attachedFiles.slice(0, -1) })),

  clearInput: () => set({ input: '', attachedFiles: [] }),

  setStreaming: (streaming, requestId = null) =>
    set({ isStreaming: streaming, currentRequestId: requestId }),

  appendStreamBuffer: (chunk) =>
    set((s) => ({ streamBuffer: s.streamBuffer + chunk })),

  setStreamBuffer: (buffer) => set({ streamBuffer: buffer }),

  resetStreamBuffer: () => set({ streamBuffer: '', lastWrittenContents: {} }),

  setLastWrittenContent: (path, content) =>
    set((s) => ({
      lastWrittenContents: { ...s.lastWrittenContents, [path]: content }
    })),

  getChangedStreamingFiles: (files) => {
    const { lastWrittenContents } = get()
    return files.filter((f) => lastWrittenContents[f.path] !== f.content)
  },

  clearMessages: () =>
    set({ messages: [], historyProjectPath: null, streamBuffer: '', lastWrittenContents: {} }),

  hydrateMessages: (messages) =>
    set({ messages, streamBuffer: '', lastWrittenContents: {} }),

  hydrateProjectMessages: (projectPath, messages) =>
    set({
      messages,
      historyProjectPath: projectPath,
      streamBuffer: '',
      lastWrittenContents: {}
    }),

  clearProjectHistory: () =>
    set({ messages: [], historyProjectPath: null, streamBuffer: '', lastWrittenContents: {} })
}))
