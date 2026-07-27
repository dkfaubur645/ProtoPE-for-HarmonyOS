import { ExpertChatLayout } from './ExpertChatLayout'
import { useExpertConversations } from '@renderer/hooks/useExpertConversations'
import { useKeyboardShortcuts } from '@renderer/hooks/useKeyboardShortcuts'

export function ExpertChatApp() {
  useExpertConversations()
  useKeyboardShortcuts()

  return <ExpertChatLayout />
}
