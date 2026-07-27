import { motion } from 'framer-motion'
import { TitleBarIconButton } from '@renderer/components/titlebar/TitleBarIconButton'
import { APP_NAME } from '@shared/constants'

interface ExcalidrawTitleBarProps {
  fileName: string
  isDirty: boolean
  onSave: () => void
  hasFile: boolean
}

function SaveIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path
        d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
        strokeLinejoin="round"
      />
      <path d="M17 21v-8H7v8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 3v5h8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ExcalidrawTitleBar({ fileName, isDirty, onSave, hasFile }: ExcalidrawTitleBarProps) {
  return (
    <header
      className="drag-region flex items-center h-[var(--titlebar-height)] shrink-0
                 bg-surface/75 glass border-b border-border-subtle select-none"
    >
      <div className="no-drag flex items-center gap-2 shrink-0 pl-2">
        {hasFile ? (
          <TitleBarIconButton
            icon={<SaveIcon />}
            label="保存"
            onClick={onSave}
            rotateOnHover={0}
          />
        ) : null}
      </div>

      <div className="flex-1 flex items-center justify-center min-w-0 px-3">
        <motion.span
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="text-[11px] font-medium text-foreground-muted truncate max-w-[320px]"
        >
          {fileName}
          {isDirty ? ' · 未保存' : ''}
        </motion.span>
      </div>

      <div className="no-drag flex items-center gap-2 pr-1 shrink-0" />
    </header>
  )
}
