import { motion } from 'framer-motion'
import { TitleBar } from './TitleBar'
import { Sidebar } from './Sidebar'
import { CollapsiblePanel, Panel } from '@renderer/components/ui/Panel'
import { CodeEditor } from '@renderer/components/editor/CodeEditor'
import { PreviewPanel } from '@renderer/components/preview/PreviewPanel'
import { ChatPanel } from '@renderer/components/chat/ChatPanel'
import { AgentPanel } from '@renderer/components/agent/AgentPanel'
import { useAppStore } from '@renderer/stores/useAppStore'
import { IconButton } from '@renderer/components/ui/IconButton'
import { APP_VERSION } from '@shared/constants'

export function AppLayout() {
  const {
    sidebarVisible,
    rightPanelVisible,
    rightPanelMode,
    panelView,
    setPanelView,
    setRightPanelMode
  } = useAppStore()

  return (
    <div className="flex flex-col h-full w-full">
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        <CollapsiblePanel visible={sidebarVisible} width={240}>
          <Sidebar />
        </CollapsiblePanel>

        <div className="flex flex-1 overflow-hidden">
          {(panelView === 'editor' || panelView === 'split') && (
            <motion.div
              layout
              className={`overflow-hidden border-r border-border-subtle ${
                panelView === 'split' ? 'w-1/2' : 'flex-1'
              }`}
            >
              <CodeEditor />
            </motion.div>
          )}

          {(panelView === 'preview' || panelView === 'split') && (
            <motion.div
              layout
              className={`overflow-hidden ${
                panelView === 'split' ? 'w-1/2' : 'flex-1'
              }`}
            >
              <PreviewPanel />
            </motion.div>
          )}
        </div>

        <CollapsiblePanel visible={rightPanelVisible} width={360} side="right">
          <Panel
            title="AI"
            actions={
              <div className="flex items-center gap-0.5">
                <IconButton
                  label="Chat mode"
                  active={rightPanelMode === 'chat'}
                  onClick={() => setRightPanelMode('chat')}
                  icon={<span className="text-[10px]">💬</span>}
                />
                <IconButton
                  label="Agent mode"
                  active={rightPanelMode === 'agent'}
                  onClick={() => setRightPanelMode('agent')}
                  icon={<span className="text-[10px]">🤖</span>}
                />
              </div>
            }
          >
            {rightPanelMode === 'chat' ? <ChatPanel /> : <AgentPanel />}
          </Panel>
        </CollapsiblePanel>
      </div>

      <StatusBar panelView={panelView} setPanelView={setPanelView} />
    </div>
  )
}

function StatusBar({
  panelView,
  setPanelView
}: {
  panelView: string
  setPanelView: (view: 'editor' | 'preview' | 'split') => void
}) {
  const views = [
    { id: 'editor' as const, label: 'Editor' },
    { id: 'split' as const, label: 'Split' },
    { id: 'preview' as const, label: 'Preview' }
  ]

  return (
    <div className="flex items-center justify-between h-7 px-3 bg-surface border-t border-border-subtle shrink-0">
      <span className="text-[10px] text-foreground-subtle">ProtoPE v{APP_VERSION}</span>
      <div className="flex items-center gap-1">
        {views.map((view) => (
          <motion.button
            key={view.id}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setPanelView(view.id)}
            className={`
              px-2 py-0.5 text-[10px] rounded-md transition-colors
              ${panelView === view.id
                ? 'bg-accent-muted text-accent'
                : 'text-foreground-subtle hover:text-foreground-muted'
              }
            `}
          >
            {view.label}
          </motion.button>
        ))}
      </div>
    </div>
  )
}
