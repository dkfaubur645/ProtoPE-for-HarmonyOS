import { motion } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { tabSpring } from '@renderer/lib/motion'
import type { ViewTab } from '@renderer/stores/useAppStore'

const EDITABLE_TABS: { id: ViewTab; label: string }[] = [
  { id: 'create', label: '创建' },
  { id: 'requirements', label: '需求' },
  { id: 'preview', label: '预览' }
]

export function TitleBarTabs() {
  const activeViewTab = useAppStore((s) => s.activeViewTab)
  const setActiveViewTab = useAppStore((s) => s.setActiveViewTab)
  const { isPreviewLocked } = useProjectPermissions()

  if (isPreviewLocked) {
    return (
      <div
        className="no-drag flex items-center px-3.5 py-1 rounded-full
                   bg-border-subtle/80 border border-border/50"
      >
        <span className="text-[11px] font-medium text-foreground select-none">预览模式</span>
      </div>
    )
  }

  return (
    <div
      className="no-drag relative flex items-center p-0.5 rounded-full
                 bg-border-subtle/80 border border-border/50"
    >
      {EDITABLE_TABS.map((tab) => {
        const isActive = activeViewTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveViewTab(tab.id)}
            className={`
              relative z-10 px-3.5 py-1 text-[11px] font-medium select-none
              transition-colors duration-200 rounded-full
              ${isActive ? 'text-foreground' : 'text-foreground-muted hover:text-foreground'}
            `}
          >
            {isActive ? (
              <motion.div
                layoutId="titlebar-tab-pill"
                className="absolute inset-0 rounded-full bg-surface-elevated
                           border border-border/60 shadow-soft"
                transition={tabSpring}
              />
            ) : null}
            <span className="relative z-10">{tab.label}</span>
          </button>
        )
      })}
    </div>
  )
}
