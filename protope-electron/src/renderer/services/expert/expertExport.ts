import type { ChatMessage } from '@shared/types/ai'
import type { ExpertConversation } from '@shared/types/expert'
import {
  buildConversationWordHtml,
  buildMessagePairWordHtml,
  sanitizeWordFilename
} from '@shared/expert/wordExport'
import type { IPCClient } from '@renderer/services/ipc/IPCClient'

export async function exportConversationToWord(
  ipc: IPCClient,
  conversation: ExpertConversation,
  expertName?: string
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  const html = buildConversationWordHtml(conversation, expertName)
  const result = await ipc.saveContent({
    content: html,
    defaultName: sanitizeWordFilename(conversation.title),
    extension: 'doc'
  })

  if (!result.success) {
    if (result.error === 'Cancelled') return { success: false, cancelled: true }
    return { success: false, error: result.error ?? '导出失败' }
  }

  return { success: true }
}

export async function exportMessagePairToWord(
  ipc: IPCClient,
  conversation: ExpertConversation,
  assistantMessage: ChatMessage,
  expertName?: string
): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
  const messages = conversation.messages
  const assistantIndex = messages.findIndex((message) => message.id === assistantMessage.id)
  if (assistantIndex <= 0) {
    return { success: false, error: '未找到对应的用户问题' }
  }

  let userMessage: ChatMessage | undefined
  for (let index = assistantIndex - 1; index >= 0; index--) {
    const message = messages[index]
    if (message.role === 'user' && message.kind !== 'step' && message.kind !== 'thinking') {
      userMessage = message
      break
    }
  }

  if (!userMessage) {
    return { success: false, error: '未找到对应的用户问题' }
  }

  const html = buildMessagePairWordHtml(
    conversation.title,
    userMessage,
    assistantMessage,
    expertName
  )

  const result = await ipc.saveContent({
    content: html,
    defaultName: sanitizeWordFilename(`${conversation.title}-摘录`),
    extension: 'doc'
  })

  if (!result.success) {
    if (result.error === 'Cancelled') return { success: false, cancelled: true }
    return { success: false, error: result.error ?? '导出失败' }
  }

  return { success: true }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
