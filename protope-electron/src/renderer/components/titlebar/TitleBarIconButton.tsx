import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { titleBarIconSpring } from '@renderer/lib/motion'

interface TitleBarIconButtonProps {
  icon: ReactNode
  label: string
  onClick?: () => void
  active?: boolean
  rotateOnHover?: number
  /**
   * Visual treatment for the `active` state.
   * - `accent` (default): icon turns accent color and gets a soft accent-muted pill
   *   background (used by sidebar/settings/etc.).
   * - `subtle`: icon keeps the default `text-foreground-muted` color and only gains
   *   the rounded-rect background pill — used when the icon should not change color
   *   on toggle (e.g. AI chat panel).
   */
  activeStyle?: 'accent' | 'subtle'
}

export function TitleBarIconButton({
  icon,
  label,
  onClick,
  active = false,
  rotateOnHover = 12,
  activeStyle = 'accent'
}: TitleBarIconButtonProps) {
  const activeClass =
    activeStyle === 'subtle'
      ? 'text-foreground-muted bg-accent-muted'
      : 'text-accent bg-accent-muted'

  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      initial={false}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      transition={titleBarIconSpring}
      className={`
        no-drag relative flex items-center justify-center
        w-7 h-7 rounded-lg overflow-hidden
        transition-colors duration-200
        ${active
          ? activeClass
          : 'text-foreground-muted hover:text-foreground'
        }
      `}
    >
      <motion.span
        className="absolute inset-0 bg-border-subtle opacity-0"
        whileHover={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      <motion.span
        className="relative flex items-center justify-center"
        whileHover={{ rotate: rotateOnHover }}
        transition={titleBarIconSpring}
      >
        {icon}
      </motion.span>
    </motion.button>
  )
}
