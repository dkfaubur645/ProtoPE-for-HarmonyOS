import { useEffect } from 'react'
import { SHORTCUT_IDS } from '@shared/shortcuts/defaults'
import { matchesAccelerator } from '@shared/shortcuts/utils'
import { useShortcutStore } from '@renderer/stores/useShortcutStore'
import { usePlatform } from '@renderer/hooks/usePlatform'
import { useIPC } from '@renderer/hooks/useIPC'
import { executeShortcut } from '@renderer/services/shortcuts/shortcutActions'

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
}

function isChatInputElement(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('[data-chat-input]'))
}

function shouldHandleShortcut(
  id: (typeof SHORTCUT_IDS)[number],
  accelerator: string,
  event: KeyboardEvent
): boolean {
  const inEditable = isEditableElement(event.target)
  const inChatInput = isChatInputElement(event.target)

  if (id === 'ai-send') {
    if (accelerator === 'Enter') {
      return inChatInput && !event.shiftKey
    }
    if (inEditable && !accelerator.includes('CmdOrCtrl')) return false
    return true
  }

  if (inEditable && !accelerator.includes('CmdOrCtrl')) return false
  return true
}

export function useKeyboardShortcuts(): void {
  const shortcuts = useShortcutStore((s) => s.shortcuts)
  const recordingId = useShortcutStore((s) => s.recordingId)
  const { isMac } = usePlatform()
  const ipc = useIPC()

  useEffect(() => {
    ipc.syncShortcuts(shortcuts)
  }, [ipc, shortcuts])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (recordingId) return
      if (event.repeat) return

      for (const id of SHORTCUT_IDS) {
        const accelerator = shortcuts[id]
        if (!matchesAccelerator(event, accelerator, isMac)) continue
        if (!shouldHandleShortcut(id, accelerator, event)) continue

        event.preventDefault()
        executeShortcut(id)
        return
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [shortcuts, recordingId, isMac])
}
