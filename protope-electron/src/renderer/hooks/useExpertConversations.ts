import { useEffect, useRef } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'
import {
  restoreExpertConversations,
  saveExpertConversations
} from '@renderer/services/expert/expertConversations'

const SAVE_DEBOUNCE_MS = 500

export function useExpertConversations(): void {
  const ipc = useIPC()
  const conversations = useExpertChatStore((s) => s.conversations)
  const hydrated = useExpertChatStore((s) => s.hydrated)
  const isStreaming = useExpertChatStore((s) => s.isStreaming)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loadedRef = useRef(false)

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    void restoreExpertConversations(ipc)
  }, [ipc])

  useEffect(() => {
    if (!hydrated || isStreaming) return

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    saveTimerRef.current = setTimeout(() => {
      void saveExpertConversations(ipc, conversations)
    }, SAVE_DEBOUNCE_MS)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
      }
    }
  }, [conversations, hydrated, ipc, isStreaming])
}
