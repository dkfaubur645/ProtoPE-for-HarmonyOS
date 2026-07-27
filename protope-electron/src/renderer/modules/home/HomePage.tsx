import { useCallback, useState } from 'react'
import { CreatePrototypePanel } from '@renderer/components/home/CreatePrototypePanel'
import { RecentProjectsPanel } from '@renderer/components/home/RecentProjectsPanel'
import { StartupSidebar } from '@renderer/components/home/StartupSidebar'
import { StartupWindowBar } from '@renderer/components/home/StartupWindowBar'
import type { StartupActionId, StartupSection } from '@renderer/components/home/startupTypes'
import { useHomeActions } from '@renderer/hooks/useHomeActions'

export function HomePage() {
  const [activeSection, setActiveSection] = useState<StartupSection>('create')
  const {
    handleNewProject,
    handleOpenProject,
    handleOpenRecentProject,
    handleExpertChat,
    handleCreateDiagram,
    handleHelpManual,
    handleOpenSettings,
    handleOpenTemplateSettings,
    handleTemplateAction
  } = useHomeActions()

  const handleSelect = useCallback(
    (id: StartupActionId) => {
      switch (id) {
        case 'create':
        case 'recent':
          setActiveSection(id)
          break
        case 'open':
          void handleOpenProject()
          break
        case 'expert':
          void handleExpertChat()
          break
        case 'diagram':
          void handleCreateDiagram()
          break
        case 'help':
          void handleHelpManual()
          break
        case 'settings':
          handleOpenSettings()
          break
      }
    },
    [handleOpenProject, handleExpertChat, handleCreateDiagram, handleHelpManual, handleOpenSettings]
  )

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-surface-elevated">
      <StartupWindowBar />
      <StartupSidebar activeSection={activeSection} onSelect={handleSelect} />

      <main className="min-w-0 flex-1 overflow-y-auto bg-surface-elevated pt-8">
        {activeSection === 'create' ? (
          <CreatePrototypePanel
            onCreateBlank={handleNewProject}
            onTemplateAction={handleTemplateAction}
            onAddTemplate={handleOpenTemplateSettings}
          />
        ) : (
          <RecentProjectsPanel onOpenRecentProject={handleOpenRecentProject} />
        )}
      </main>
    </div>
  )
}
