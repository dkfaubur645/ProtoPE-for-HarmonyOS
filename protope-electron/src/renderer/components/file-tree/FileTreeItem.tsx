import { motion } from 'framer-motion'
import type { FileNode } from '@shared/types/project'
import { useEditorStore } from '@renderer/stores/useEditorStore'

interface FileTreeItemProps {
  node: FileNode
  depth: number
  expanded?: boolean
  onToggle?: () => void
  onClick?: () => void
}

const fileIcons: Record<string, string> = {
  '.html': '📄',
  '.css': '🎨',
  '.js': '⚡'
}

export function FileTreeItem({ node, depth, expanded, onToggle, onClick }: FileTreeItemProps) {
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const isActive = node.type === 'file' && activeTabId === node.path
  const isDir = node.type === 'directory'

  return (
    <motion.button
      whileHover={{ backgroundColor: 'var(--color-border-subtle)' }}
      onClick={isDir ? onToggle : onClick}
      className={`
        w-full flex items-center gap-1.5 px-2 py-1 text-left
        text-xs transition-colors duration-150
        ${isActive ? 'bg-accent-muted text-accent' : 'text-foreground-muted hover:text-foreground'}
      `}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      {isDir ? (
        <motion.span
          animate={{ rotate: expanded ? 90 : 0 }}
          transition={{ duration: 0.15 }}
          className="text-[10px] w-3 shrink-0"
        >
          ▶
        </motion.span>
      ) : (
        <span className="w-3 shrink-0" />
      )}
      <span className="shrink-0">
        {isDir ? '📁' : fileIcons[node.extension ?? ''] ?? '📄'}
      </span>
      <span className="truncate">{node.name}</span>
    </motion.button>
  )
}
