import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { GeneralSettings } from './GeneralSettings'
import { ModelSettings } from './ModelSettings'
import { ExpertSettings } from './ExpertSettings'
import { WebSearchSettings } from './WebSearchSettings'
import { SystemSettings } from './SystemSettings'
import { TemplateSettings } from './TemplateSettings'
import { AboutSettings } from './AboutSettings'
import { usePlatform } from '@renderer/hooks/usePlatform'
import type { SettingsSection } from '@shared/types/settings'

const NAV_ITEMS: Array<{ id: SettingsSection; label: string; icon: string }> = [
  { id: 'general', label: '通用设置', icon: '◐' },
  { id: 'templates', label: '模板管理', icon: '▣' },
  { id: 'model', label: '模型配置', icon: '✦' },
  { id: 'experts', label: '专家配置', icon: '◎' },
  { id: 'webSearch', label: '联网搜索', icon: '⌁' },
  { id: 'system', label: '系统设置', icon: '⚙' },
  { id: 'about', label: '关于 ProtoPE', icon: '◈' }
]

function SettingsContent({ section }: { section: SettingsSection }) {
  switch (section) {
    case 'general':
      return <GeneralSettings />
    case 'model':
      return <ModelSettings />
    case 'experts':
      return <ExpertSettings />
    case 'webSearch':
      return <WebSearchSettings />
    case 'templates':
      return <TemplateSettings />
    case 'system':
      return <SystemSettings />
    case 'about':
      return <AboutSettings />
  }
}

function SettingsContentArea({ section }: { section: SettingsSection }) {
  return (
    <div className="px-6 py-5">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={section}
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.15 }}
        >
          <SettingsContent section={section} />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

interface SettingsPanelProps {
  section: SettingsSection
  onSectionChange: (section: SettingsSection) => void
  onClose?: () => void
  standalone?: boolean
}

export function SettingsPanel({
  section,
  onSectionChange,
  onClose,
  standalone = false
}: SettingsPanelProps) {
  const { isWindows } = usePlatform()
  const useWindowsStandaloneLayout = standalone && isWindows
  const sidebarTitleClass = useWindowsStandaloneLayout ? 'pt-4 pb-3' : standalone ? 'pt-12 pb-4' : 'py-4'

  return (
    <div className={`relative flex h-full w-full overflow-hidden border-border bg-surface-elevated ${standalone ? '' : 'rounded-2xl border shadow-panel'}`}>
      <aside className={`w-52 shrink-0 border-r border-border-subtle bg-surface flex flex-col overflow-hidden ${standalone ? '' : 'rounded-l-2xl'}`}>
        <div className={`drag-region px-4 ${sidebarTitleClass}`}>
          <h1 className="text-sm font-semibold text-foreground">设置</h1>
        </div>
        <nav className="flex-1 p-2 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSectionChange(item.id)}
                className={`
                  no-drag flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm text-left transition-colors
                  ${active
                    ? 'bg-accent-muted text-foreground font-medium'
                    : 'text-foreground-muted hover:text-foreground hover:bg-border-subtle'}
                `}
              >
                <span className="text-xs opacity-70">{item.icon}</span>
                {item.label}
              </button>
            )
          })}
        </nav>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {useWindowsStandaloneLayout ? (
          <div className="drag-region flex h-[var(--titlebar-height)] shrink-0 items-center justify-end bg-white pr-[138px]" />
        ) : (
          <div className="drag-region flex items-center justify-end px-4 py-3 shrink-0">
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="no-drag w-7 h-7 flex items-center justify-center rounded-lg text-foreground-muted
                           hover:text-foreground hover:bg-border-subtle transition-colors text-lg leading-none"
                aria-label="关闭"
              >
                ×
              </button>
            ) : null}
          </div>
        )}
        <div className="flex-1 overflow-y-auto min-h-0">
          <SettingsContentArea section={section} />
        </div>
      </div>
    </div>
  )
}

export function SettingsModal() {
  const settingsOpen = useAppStore((s) => s.settingsOpen)
  const settingsSection = useAppStore((s) => s.settingsSection)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const setSettingsSection = useAppStore((s) => s.setSettingsSection)

  useEffect(() => {
    if (!settingsOpen) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [settingsOpen, setSettingsOpen])

  return (
    <AnimatePresence>
      {settingsOpen ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
        >
          <button
            type="button"
            aria-label="关闭设置"
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSettingsOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative w-full max-w-3xl h-[min(640px,85vh)]"
            onClick={(e) => e.stopPropagation()}
          >
            <SettingsPanel
              section={settingsSection}
              onSectionChange={setSettingsSection}
              onClose={() => setSettingsOpen(false)}
            />
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
