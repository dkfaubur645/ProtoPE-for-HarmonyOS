import { motion, AnimatePresence } from 'framer-motion'
import { useWritePermissionStore } from '@renderer/stores/useWritePermissionStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { requestSystemFolderAccess } from '@renderer/services/ai/writePermission'

export function WritePermissionPrompt() {
  const ipc = useIPC()
  const pending = useWritePermissionStore((s) => s.pending)
  const resolvePending = useWritePermissionStore((s) => s.resolvePending)
  const grantAllForProject = useWritePermissionStore((s) => s.grantAllForProject)

  const handleGrant = async (decision: 'once' | 'all') => {
    if (!pending) return

    if (pending.reason === 'system-access') {
      const ok = await requestSystemFolderAccess(ipc, pending.projectRoot)
      if (!ok) {
        resolvePending('deny')
        return
      }
    }

    if (decision === 'all') {
      grantAllForProject(pending.projectRoot)
    }

    resolvePending(decision)
  }

  const fileLabel =
    pending && pending.filePaths.length > 0
      ? pending.filePaths.slice(0, 3).join('、') +
        (pending.filePaths.length > 3 ? ` 等 ${pending.filePaths.length} 个` : '')
      : '项目文件'

  const title =
    pending?.reason === 'system-access'
      ? '需要系统文件访问权限'
      : 'AI 需要写入项目文件'

  const description =
    pending?.reason === 'system-access'
      ? `无法写入 ${fileLabel}，请在系统对话框中选择项目文件夹以授权。`
      : `即将写入 ${fileLabel}，是否允许？`

  return (
    <AnimatePresence>
      {pending ? (
        <motion.div
          key={pending.id}
          initial={{ opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className="absolute bottom-full left-3 right-3 mb-2 z-20
                     rounded-lg border border-border bg-surface shadow-panel px-3 py-2.5"
        >
          <p className="text-[11px] font-medium text-foreground leading-snug">{title}</p>
          <p className="text-[10px] text-foreground-muted mt-0.5 leading-relaxed">{description}</p>

          <div className="flex items-center justify-end gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => resolvePending('deny')}
              className="px-2 py-0.5 text-[10px] rounded-md text-foreground-muted
                         hover:bg-surface-hover transition-colors"
            >
              拒绝
            </button>
            <button
              type="button"
              onClick={() => void handleGrant('once')}
              className="px-2 py-0.5 text-[10px] rounded-md border border-border
                         text-foreground hover:bg-surface-hover transition-colors"
            >
              允许一次
            </button>
            <button
              type="button"
              onClick={() => void handleGrant('all')}
              className="px-2 py-0.5 text-[10px] rounded-md bg-accent text-white
                         hover:bg-accent-hover transition-colors"
            >
              全部允许
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
