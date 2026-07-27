import { useEffect, useRef } from 'react'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useIPC } from '@renderer/hooks/useIPC'
import {
  loadChatHistory,
  restoreProjectChatHistory,
  saveChatHistory
} from '@renderer/services/chat/chatHistory'

const SAVE_DEBOUNCE_MS = 500

export function useChatHistory() {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const messages = useChatStore((s) => s.messages)
  const historyProjectPath = useChatStore((s) => s.historyProjectPath)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!rootPath) {
      useChatStore.getState().clearProjectHistory()
      return
    }

    const { historyProjectPath: loadedFor } = useChatStore.getState()
    if (loadedFor && pathsEqual(loadedFor, rootPath)) return

    let cancelled = false

    const run = async () => {
      const persisted = await loadChatHistory(ipc, rootPath)
      if (cancelled) return
      useChatStore.getState().hydrateProjectMessages(rootPath, persisted)
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [ipc, rootPath])

  useEffect(() => {
    if (!rootPath || isStreaming) return
    if (!historyProjectPath || !pathsEqual(historyProjectPath, rootPath)) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      void saveChatHistory(ipc, rootPath, messages)
    }, SAVE_DEBOUNCE_MS)

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [ipc, rootPath, historyProjectPath, messages, isStreaming])

  return { restoreProjectChatHistory: (projectPath: string) => restoreProjectChatHistory(ipc, projectPath) }
}
