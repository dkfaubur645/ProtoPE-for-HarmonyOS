import type { ChatMessage } from '@shared/types/ai'
import { PROJECT_META_DIR, CHAT_HISTORY_FILENAME } from '@shared/constants'
import { joinPath, pathsEqual } from '@renderer/components/file-tree/tree-utils'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import { useChatStore } from '@renderer/stores/useChatStore'

const HISTORY_VERSION = 1

interface PersistedChatHistory {
  version: number
  messages: ChatMessage[]
}

export function getChatHistoryPath(projectRoot: string): string {
  return joinPath(joinPath(projectRoot, PROJECT_META_DIR), CHAT_HISTORY_FILENAME)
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

function normalizeMessages(messages: unknown): ChatMessage[] {
  if (!Array.isArray(messages)) return []
  return messages
    .filter(isValidChatMessage)
    .filter((message) => !message.isStreaming)
    .filter((message) => !(message.kind === 'step' && message.step?.status === 'running'))
    .map((message) => {
      if (message.kind !== 'tasks' || !message.taskList) {
        return { ...message, isStreaming: false }
      }

      return {
        ...message,
        isStreaming: false,
        taskList: {
          ...message.taskList,
          items: message.taskList.items.map((item) =>
            item.status === 'running' ? { ...item, status: 'pending' as const } : item
          )
        }
      }
    })
}

export function isChatHistoryPath(filePath: string, projectRoot: string): boolean {
  return pathsEqual(filePath, getChatHistoryPath(projectRoot))
}

export async function hasChatHistoryFile(
  ipc: IPCClient,
  projectRoot: string
): Promise<boolean> {
  const stat = await ipc.statPath(getChatHistoryPath(projectRoot))
  return Boolean(stat.success && stat.data?.isFile)
}

export async function restoreProjectChatHistory(
  ipc: IPCClient,
  projectRoot: string
): Promise<ChatMessage[]> {
  const messages = await loadChatHistory(ipc, projectRoot)
  useChatStore.getState().hydrateProjectMessages(projectRoot, messages)
  return messages
}

export async function loadChatHistory(
  ipc: IPCClient,
  projectRoot: string
): Promise<ChatMessage[]> {
  const filePath = getChatHistoryPath(projectRoot)
  const stat = await ipc.statPath(filePath)
  if (!stat.success || !stat.data?.isFile) return []

  const result = await ipc.readFile(filePath)
  if (!result.success || !result.data?.content) return []

  try {
    const parsed = JSON.parse(result.data.content) as PersistedChatHistory
    if (!parsed || !Array.isArray(parsed.messages)) return []
    return normalizeMessages(parsed.messages)
  } catch {
    return []
  }
}

function sanitizeMessages(messages: ChatMessage[]): ChatMessage[] {
  return normalizeMessages(messages)
}

export async function saveChatHistory(
  ipc: IPCClient,
  projectRoot: string,
  messages: ChatMessage[]
): Promise<void> {
  const filePath = getChatHistoryPath(projectRoot)
  const payload: PersistedChatHistory = {
    version: HISTORY_VERSION,
    messages: sanitizeMessages(messages)
  }

  await ipc.writeFile(filePath, JSON.stringify(payload, null, 2))
}

export async function clearChatHistory(
  ipc: IPCClient,
  projectRoot: string
): Promise<void> {
  const filePath = getChatHistoryPath(projectRoot)
  const stat = await ipc.statPath(filePath)
  if (stat.success && stat.data?.isFile) {
    await ipc.deletePath(filePath)
  }
  useChatStore.getState().hydrateProjectMessages(projectRoot, [])
}
