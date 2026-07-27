import { motion } from 'framer-motion'
import { titleBarIconSpring } from '@renderer/lib/motion'
import { WebSearchIcon } from '@renderer/components/titlebar/TitleBarIcons'
import { useExpertChatStore } from '@renderer/stores/useExpertChatStore'

interface WebSearchToggleProps {
  disabled?: boolean
}

export function WebSearchToggle({ disabled = false }: WebSearchToggleProps) {
  const enabled = useExpertChatStore((s) => s.webSearchEnabled)
  const setEnabled = useExpertChatStore((s) => s.setWebSearchEnabled)

  return (
    <motion.button
      type="button"
      aria-label={enabled ? '联网搜索：已开启' : '联网搜索：已关闭'}
      title={enabled ? '联网搜索：已开启' : '联网搜索：已关闭'}
      disabled={disabled}
      onClick={() => setEnabled(!enabled)}
      initial={false}
      whileHover={disabled ? undefined : { scale: 1.06 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={titleBarIconSpring}
      className={`
        no-drag relative flex items-center justify-center
        w-7 h-7 rounded-lg overflow-hidden transition-colors duration-200
        disabled:opacity-50 disabled:cursor-not-allowed
        ${enabled
          ? 'text-accent bg-accent-muted'
          : 'text-foreground-muted hover:text-foreground'}
      `}
    >
      <WebSearchIcon active={enabled} />
    </motion.button>
  )
}
