import type { IPCClient } from '@renderer/services/ipc/IPCClient'
import type { AttachedFileTag } from '@shared/types/ai'
import type { PreviewElementContext } from '@shared/preview/previewRuntime'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { randomUUID } from '@renderer/utils/id'
import {
  detectAttachmentLanguage,
  isSupportedChatAttachmentName
} from '@renderer/services/chat/attachmentFileSupport'

export async function attachPathToChat(
  ipc: IPCClient,
  targetPath: string,
  kind: 'file' | 'directory'
) {
  const name = targetPath.split(/[/\\]/).pop() ?? targetPath

  if (kind === 'file') {
    if (!isSupportedChatAttachmentName(name)) {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '无法添加',
        message: '该文件格式不在资源管理器支持范围内'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }

    const stat = await ipc.statPath(targetPath)
    if (!stat.success || !stat.data?.isFile) {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '无法添加',
        message: stat.error ?? '文件不存在或无法访问'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }
  } else {
    const stat = await ipc.statPath(targetPath)
    if (!stat.success || !stat.data?.isDirectory) {
      useAppStore.getState().setDemoToast({
        id: randomUUID(),
        title: '无法添加',
        message: '文件夹不存在或无法访问'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
      return
    }
  }

  useChatStore.getState().addAttachedFile({
    id: randomUUID(),
    path: targetPath,
    name,
    kind,
    language: kind === 'file' ? detectAttachmentLanguage(name) : undefined
  })
}

export async function attachFileByPath(ipc: IPCClient, filePath: string) {
  await attachPathToChat(ipc, filePath, 'file')
}

export function attachElementToChat(element: PreviewElementContext) {
  const previewPath = useAppStore.getState().previewHtmlPath
  const path = previewPath ? `${previewPath}#${element.selector}` : `#${element.selector}`

  useChatStore.getState().addAttachedFile({
    id: randomUUID(),
    path,
    name: element.label,
    kind: 'element',
    language: 'html',
    elementHtml: element.outerHtml,
    elementSelector: element.selector
  })
}
