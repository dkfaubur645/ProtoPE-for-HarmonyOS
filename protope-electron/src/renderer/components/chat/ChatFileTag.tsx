import { motion } from 'framer-motion'
import type { AttachedFileTag } from '@shared/types/ai'
import { FileTypeIcon } from '@renderer/components/file-tree/FileTreeIcons'
import { getAttachmentExtension } from '@renderer/services/chat/attachmentFileSupport'

interface ChatFileTagProps {
  file: AttachedFileTag
  onRemove?: () => void
  compact?: boolean
  onAccent?: boolean
}

function ElementIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="shrink-0 opacity-80">
      <path
        d="M8 6L4 10L8 14M16 6L20 10L16 14M14 4L10 20"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ChatFileTag({ file, onRemove, compact = false, onAccent = false }: ChatFileTagProps) {
  const isFolder = file.kind === 'directory'
  const isElement = file.kind === 'element'
  const extension = isFolder || isElement ? undefined : getAttachmentExtension(file.name || file.path)

  return (
    <motion.span
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className={`
        inline-flex items-center gap-1 align-middle shrink-0 max-w-full
        rounded-md border
        ${onAccent
          ? 'border-accent-foreground/20 bg-accent-foreground/12 text-accent-foreground'
          : 'border-border-subtle/80 bg-foreground/[0.06] text-foreground/85'
        }
        ${compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[11px]'}
      `}
    >
      {isElement ? (
        <ElementIcon />
      ) : (
        <FileTypeIcon
          extension={extension}
          type={isFolder ? 'directory' : 'file'}
        />
      )}
      <span className={`truncate ${compact ? 'max-w-[160px]' : 'max-w-[140px]'}`}>
        {isFolder ? `${file.name}/` : file.name}
      </span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 opacity-50 hover:opacity-100 transition-opacity"
          aria-label="移除引用"
        >
          ×
        </button>
      ) : null}
    </motion.span>
  )
}
