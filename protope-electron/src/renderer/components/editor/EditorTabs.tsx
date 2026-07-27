import { motion } from 'framer-motion'
import { useEditorStore } from '@renderer/stores/useEditorStore'

export function EditorTabs() {
  const { tabs, activeTabId, setActiveTab, closeTab } = useEditorStore()

  if (tabs.length === 0) return null

  return (
    <div className="flex items-center h-9 bg-surface border-b border-border-subtle overflow-x-auto shrink-0">
      {tabs.map((tab) => (
        <motion.button
          key={tab.id}
          layout
          onClick={() => setActiveTab(tab.id)}
          className={`
            group flex items-center gap-2 px-3 h-full text-xs shrink-0
            border-r border-border-subtle transition-colors
            ${activeTabId === tab.id
              ? 'bg-surface-elevated text-foreground'
              : 'text-foreground-muted hover:text-foreground hover:bg-border-subtle'
            }
          `}
        >
          <span>{getFileIcon(tab.language)}</span>
          <span>{tab.name}</span>
          {tab.isDirty ? <span className="w-1.5 h-1.5 rounded-full bg-accent" /> : null}
          <span
            role="button"
            onClick={(e) => {
              e.stopPropagation()
              closeTab(tab.id)
            }}
            className="opacity-0 group-hover:opacity-100 ml-1 text-foreground-subtle hover:text-foreground transition-opacity"
          >
            ×
          </span>
        </motion.button>
      ))}
    </div>
  )
}

function getFileIcon(language: string): string {
  switch (language) {
    case 'css': return '🎨'
    case 'javascript': return '⚡'
    default: return '📄'
  }
}
