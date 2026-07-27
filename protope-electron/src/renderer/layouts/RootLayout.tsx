import type { ReactNode } from 'react'
import { TitleBar } from '@renderer/components/titlebar/TitleBar'
import { DemoToast } from '@renderer/components/ui/DemoToast'
import { ResizablePanel } from '@renderer/components/ui/ResizablePanel'
import { FileTreePanel } from '@renderer/modules/file-tree/FileTreePanel'
import { ChatPanel } from '@renderer/components/chat/ChatPanel'
import { RequirementsPanel } from '@renderer/components/requirements/RequirementsPanel'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'

interface RootLayoutProps {
  children: ReactNode
  onExport?: () => void
}

export function RootLayout({ children, onExport }: RootLayoutProps) {
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const hasProject = Boolean(rootPath)
  const sidebarVisible = useAppStore((s) => s.sidebarVisible)
  const sidebarWidth = useAppStore((s) => s.sidebarWidth)
  const setSidebarWidth = useAppStore((s) => s.setSidebarWidth)
  const chatPanelVisible = useAppStore((s) => s.chatPanelVisible)
  const rightPanelWidth = useAppStore((s) => s.rightPanelWidth)
  const setRightPanelWidth = useAppStore((s) => s.setRightPanelWidth)
  const requirementsPanelVisible = useAppStore((s) => s.requirementsPanelVisible)
  const activeViewTab = useAppStore((s) => s.activeViewTab)
  const isPreviewLocked = useAppStore((s) => s.exportMode === 'preview')
  const showWorkspaceChrome = hasProject && !isPreviewLocked

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-surface">
      {hasProject ? <TitleBar hasProject={hasProject} onExport={onExport} /> : null}

      <div className="flex flex-1 overflow-hidden">
        {showWorkspaceChrome ? (
          <>
            <ResizablePanel
              visible={sidebarVisible}
              width={sidebarWidth}
              side="left"
              onWidthChange={setSidebarWidth}
            >
              <FileTreePanel />
            </ResizablePanel>

            <div className="flex flex-1 flex-col overflow-hidden min-w-0">
              <main className="flex-1 overflow-hidden relative">{children}</main>
            </div>

            <ResizablePanel
              visible={chatPanelVisible}
              width={rightPanelWidth}
              side="right"
              onWidthChange={setRightPanelWidth}
            >
              {activeViewTab === 'requirements' ? <RequirementsPanel /> : <ChatPanel />}
            </ResizablePanel>
          </>
        ) : hasProject && isPreviewLocked ? (
          <>
            <ResizablePanel
              visible={sidebarVisible}
              width={sidebarWidth}
              side="left"
              onWidthChange={setSidebarWidth}
            >
              <FileTreePanel />
            </ResizablePanel>

            <div className="flex flex-1 flex-col overflow-hidden min-w-0">
              <main className="flex-1 overflow-hidden relative">{children}</main>
            </div>

            <ResizablePanel
              visible={requirementsPanelVisible}
              width={rightPanelWidth}
              side="right"
              onWidthChange={setRightPanelWidth}
            >
              <RequirementsPanel readOnly />
            </ResizablePanel>
          </>
        ) : hasProject ? (
          <main className="flex-1 overflow-hidden relative">{children}</main>
        ) : (
          <main className="flex-1 overflow-hidden relative">{children}</main>
        )}
      </div>

      <DemoToast />
    </div>
  )
}
