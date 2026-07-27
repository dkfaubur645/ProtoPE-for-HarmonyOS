import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useDismissOnOutsideInteract } from '@renderer/hooks/useDismissOnOutsideInteract'
import { getRequirementScopeLabel } from '@shared/requirements/createRequirementFromContext'
import { formatRequirementCopyText } from '@shared/requirements/utils'
import { downloadRequirementAttachment } from '@renderer/services/requirements/requirementAttachment'
import { isPreviewableFile } from '@shared/preview/previewFileKind'
import { joinPath } from '@renderer/components/file-tree/tree-utils'
import type { RequirementItem } from '@shared/types/requirements'
import { randomUUID } from '@renderer/utils/id'
import { RequirementRichContent } from './RequirementRichContent'

interface RequirementDetailBubbleProps {
  item: RequirementItem
  x: number
  y: number
  onClose: () => void
}

export function RequirementDetailBubble({ item, x, y, onClose }: RequirementDetailBubbleProps) {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const setDemoToast = useAppStore((s) => s.setDemoToast)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)

  useDismissOnOutsideInteract(bubbleRef, onClose)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatRequirementCopyText(item))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setDemoToast({
        id: randomUUID(),
        title: '复制失败',
        message: '无法访问剪贴板'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
    }
  }

  const handleDownload = async (attachmentId: string) => {
    if (!rootPath) return
    const attachment = item.attachments.find((a) => a.id === attachmentId)
    if (!attachment) return

    const ok = await downloadRequirementAttachment(ipc, rootPath, attachment)
    if (!ok) return

    setDemoToast({
      id: randomUUID(),
      title: '下载完成',
      message: attachment.name
    })
    setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
  }

  const handlePreview = (attachmentId: string) => {
    if (!rootPath) return
    const attachment = item.attachments.find((a) => a.id === attachmentId)
    if (!attachment) return
    const absolutePath = joinPath(rootPath, attachment.path)
    if (!isPreviewableFile(absolutePath)) {
      setDemoToast({
        id: randomUUID(),
        title: '无法预览',
        message: '此格式请使用下载后在本地查看'
      })
      setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
      return
    }
    void ipc.openPath(absolutePath).then((result) => {
      if (!result?.success) {
        setDemoToast({
          id: randomUUID(),
          title: '预览失败',
          message: result?.error ?? '系统未能打开该文件'
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 2500)
      }
    })
  }

  const maxX = typeof window !== 'undefined' ? window.innerWidth - 300 : x
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 40 : y
  const left = Math.min(Math.max(12, x), maxX)
  const top = Math.min(Math.max(12, y), maxY)

  return (
    <motion.div
      ref={bubbleRef}
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 4 }}
      transition={{ type: 'spring', stiffness: 480, damping: 32 }}
      style={{ left, top }}
      className="fixed z-[220] w-[min(288px,calc(100vw-24px))] rounded-xl border border-border
                 bg-surface-elevated shadow-panel overflow-hidden"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-2.5 border-b border-border-subtle bg-amber-500/10">
        <p className="text-sm font-semibold text-foreground pr-6">{item.name || '未命名需求'}</p>
        <p className="text-[10px] text-foreground-subtle mt-0.5">
          {getRequirementScopeLabel(item.targetScope)}需求
        </p>
      </div>

      <div className="px-3 py-2.5 max-h-[200px] overflow-y-auto">
        <RequirementRichContent item={item} compact />
      </div>

      {item.attachments.length > 0 ? (
        <div className="px-3 pb-2 space-y-1">
          <p className="text-[10px] text-foreground-subtle uppercase tracking-wider">附件</p>
          {item.attachments.map((file) => (
            <div
              key={file.id}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-border-subtle transition-colors"
            >
              <span className="text-[11px] text-foreground truncate flex-1 min-w-0">{file.name}</span>
              {rootPath && isPreviewableFile(joinPath(rootPath, file.path)) ? (
                <button
                  type="button"
                  onClick={() => handlePreview(file.id)}
                  className="text-[10px] text-accent hover:text-accent/80 shrink-0"
                >
                  预览
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleDownload(file.id)}
                className="text-[10px] text-foreground-subtle hover:text-foreground shrink-0"
              >
                下载
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="px-3 py-2 border-t border-border-subtle flex justify-end gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="px-2.5 py-1 text-[11px] rounded-lg border border-border text-foreground-muted
                     hover:text-foreground hover:bg-surface transition-colors"
        >
          {copied ? '已复制' : '复制需求'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 text-[11px] rounded-lg bg-accent text-accent-foreground
                     hover:bg-accent-hover transition-colors"
        >
          关闭
        </button>
      </div>
    </motion.div>
  )
}

interface RequirementDetailBubbleHostProps {
  requirementId: string | null
  position: { x: number; y: number } | null
  items: RequirementItem[]
  onClose: () => void
}

export function RequirementDetailBubbleHost({
  requirementId,
  position,
  items,
  onClose
}: RequirementDetailBubbleHostProps) {
  const item = requirementId ? items.find((entry) => entry.id === requirementId) : null

  return (
    <AnimatePresence>
      {item && position ? (
        <RequirementDetailBubble
          key={item.id}
          item={item}
          x={position.x}
          y={position.y}
          onClose={onClose}
        />
      ) : null}
    </AnimatePresence>
  )
}
