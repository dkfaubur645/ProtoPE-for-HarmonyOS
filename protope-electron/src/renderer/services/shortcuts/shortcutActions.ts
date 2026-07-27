import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import type { ShortcutId } from '@shared/shortcuts/defaults'

let aiSendHandler: (() => void) | null = null

export function registerAISendHandler(handler: () => void): () => void {
  aiSendHandler = handler
  return () => {
    if (aiSendHandler === handler) aiSendHandler = null
  }
}

export function executeShortcut(id: ShortcutId): void {
  const { canEdit } = getProjectPermissions()

  switch (id) {
    case 'toggle-sidebar':
      if (useFileTreeStore.getState().rootPath) {
        useAppStore.getState().toggleSidebar()
      }
      break
    case 'toggle-chat':
      if (canEdit) useAppStore.getState().toggleChatPanel()
      break
    case 'ai-send':
      aiSendHandler?.()
      break
    case 'open-settings':
      useAppStore.getState().setSettingsOpen(true, 'general')
      break
    case 'view-create':
      if (useFileTreeStore.getState().rootPath && canEdit) {
        useAppStore.getState().setActiveViewTab('create')
      }
      break
    case 'view-requirements':
      if (useFileTreeStore.getState().rootPath && canEdit) {
        useAppStore.getState().setActiveViewTab('requirements')
      }
      break
    case 'view-preview':
      if (useFileTreeStore.getState().rootPath) {
        useAppStore.getState().setActiveViewTab('preview')
      }
      break
  }
}
