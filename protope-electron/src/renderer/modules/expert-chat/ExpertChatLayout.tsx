import { DemoToast } from '@renderer/components/ui/DemoToast'
import { CollapsiblePanel } from '@renderer/components/ui/Panel'
import { EXPERT_CHAT_LAYOUT } from '@shared/constants'
import { ExpertChatLayoutProvider, useExpertChatLayoutContext } from './ExpertChatLayoutContext'
import { ExpertTitleBar } from './components/ExpertTitleBar'
import { ConversationSidebar } from './components/ConversationSidebar'
import { ExpertChatContent } from './components/ExpertChatContent'

function ExpertChatBody() {
  const { containerRef, sidebarVisible } = useExpertChatLayoutContext()

  return (
    <div ref={containerRef} className="flex flex-1 overflow-hidden min-h-0">
      <CollapsiblePanel visible={sidebarVisible} width={EXPERT_CHAT_LAYOUT.sidebarWidth} side="left">
        <ConversationSidebar />
      </CollapsiblePanel>
      <main className="flex flex-1 flex-col overflow-hidden min-w-0">
        <ExpertChatContent />
      </main>
    </div>
  )
}

export function ExpertChatLayout() {
  return (
    <ExpertChatLayoutProvider>
      <div className="flex flex-col h-full w-full overflow-hidden bg-surface">
        <ExpertTitleBar />
        <ExpertChatBody />
        <DemoToast />
      </div>
    </ExpertChatLayoutProvider>
  )
}
