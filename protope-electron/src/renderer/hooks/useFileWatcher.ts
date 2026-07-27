import { useEffect, useRef, useCallback } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import type { FileChangeEvent } from '@shared/types/ai'
import { useChatStore } from '@renderer/stores/useChatStore'
import {
  isChatHistoryPath,
  restoreProjectChatHistory
} from '@renderer/services/chat/chatHistory'

const DEBOUNCE_MS = 300

export function useFileWatcher() {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const { refreshTree } = useFileTree()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRefreshRef = useRef(false)

  const scheduleTreeRefresh = useCallback(() => {
    pendingRefreshRef.current = true
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (pendingRefreshRef.current) {
        pendingRefreshRef.current = false
        void refreshTree()
      }
    }, DEBOUNCE_MS)
  }, [refreshTree])

  const syncEditorFromDisk = useCallback(
    async (filePath: string) => {
      const tab = useEditorStore.getState().tabs.find((t) => t.path === filePath)
      if (!tab) return

      if (tab.isDirty) return

      const result = await ipc.readFile(filePath)
      if (!result.success || !result.data) return

      useEditorStore.getState().reloadTabContent(tab.id, result.data.content)

      const ext = filePath.split('.').pop()?.toLowerCase()
      const previewPath = useAppStore.getState().previewHtmlPath
      if (ext === 'html' || ext === 'css' || ext === 'js') {
        if (previewPath || useEditorStore.getState().tabs.some((t) => t.name.endsWith('.html'))) {
          useAppStore.getState().refreshPreview()
        }
      }
    },
    [ipc]
  )

  useEffect(() => {
    if (!rootPath) return

    void ipc.startFileWatch(rootPath)

    const unsub = ipc.onFileChanged((event: FileChangeEvent) => {
      if (event.rootPath !== rootPath) return

      if (event.event === 'add' || event.event === 'unlink' || event.event === 'addDir' || event.event === 'unlinkDir') {
        scheduleTreeRefresh()
      }

      if (event.event === 'change' || event.event === 'add') {
        void syncEditorFromDisk(event.path)

        if (
          rootPath &&
          isChatHistoryPath(event.path, rootPath) &&
          !useChatStore.getState().isStreaming
        ) {
          void restoreProjectChatHistory(ipc, rootPath)
        }

        if (event.event === 'add') scheduleTreeRefresh()
      }

      if (event.event === 'unlink') {
        scheduleTreeRefresh()
      }
    })

    return () => {
      unsub()
      void ipc.stopFileWatch()
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [rootPath, ipc, scheduleTreeRefresh, syncEditorFromDisk])
}
