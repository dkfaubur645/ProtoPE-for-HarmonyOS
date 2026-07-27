import { motion } from 'framer-motion'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { titleBarIconSpring } from '@renderer/lib/motion'

export function ThemeToggle() {
  const resolved = useThemeStore((s) => s.resolved)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)

  return (
    <motion.button
      type="button"
      aria-label="切换主题"
      onClick={toggleTheme}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      transition={titleBarIconSpring}
      className="no-drag relative flex items-center justify-center w-7 h-7 rounded-lg
                 text-foreground-muted hover:text-foreground overflow-hidden"
    >
      <motion.span
        className="absolute inset-0 bg-border-subtle opacity-0"
        whileHover={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      <motion.span
        key={resolved}
        initial={{ opacity: 0, scale: 0.75, rotate: -30 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        whileHover={{ rotate: 20 }}
        transition={titleBarIconSpring}
        className="relative text-sm"
      >
        {resolved === 'dark' ? '☀️' : '🌙'}
      </motion.span>
    </motion.button>
  )
}
