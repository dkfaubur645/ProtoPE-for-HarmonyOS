import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { RootLayout } from '@renderer/layouts/RootLayout'
import { HomePage } from '@renderer/modules/home/HomePage'
import { ExpertChatApp } from '@renderer/modules/expert-chat/ExpertChatApp'
import { HelpManualApp } from '@renderer/modules/help-manual/HelpManualApp'
import { DiagramApp } from '@renderer/modules/diagram/DiagramApp'
import { SettingsWindowApp } from '@renderer/modules/settings/SettingsWindowApp'
import { PreviewPanel } from '@renderer/components/preview/PreviewPanel'
import { useFileWatcher } from '@renderer/hooks/useFileWatcher'
import { useMenuActions } from '@renderer/hooks/useMenuActions'
import { useChatHistory } from '@renderer/hooks/useChatHistory'
import { useRequirements } from '@renderer/hooks/useRequirements'
import { useKeyboardShortcuts } from '@renderer/hooks/useKeyboardShortcuts'
import { useExportProject } from '@renderer/hooks/useExportProject'
import { ExportProjectDialog } from '@renderer/components/export/ExportProjectDialog'

const windowHash = window.location.hash.replace(/^#/, '')
const isExpertWindow = windowHash === 'expert'
const isHelpManualWindow = windowHash === 'help-manual'
const isDiagramWindow = windowHash === 'diagram'
const isSettingsWindow = windowHash === 'settings'

function MainApp() {
  const rootPath = useFileTreeStore((s) => s.rootPath)
  useFileWatcher()
  useMenuActions()
  useChatHistory()
  useRequirements()
  useKeyboardShortcuts()
  const {
    exportDialogOpen,
    exportProgress,
    exportProgressLabel,
    exporting,
    requestExport,
    cancelExport,
    executeExport
  } = useExportProject()

  return (
    <RootLayout onExport={requestExport}>
      {rootPath ? <PreviewPanel /> : <HomePage />}
      <ExportProjectDialog
        open={exportDialogOpen}
        exporting={exporting}
        progress={exportProgress}
        progressLabel={exportProgressLabel}
        onConfirm={executeExport}
        onCancel={cancelExport}
      />
    </RootLayout>
  )
}

export function App() {
  if (isExpertWindow) {
    return <ExpertChatApp />
  }

  if (isHelpManualWindow) {
    return <HelpManualApp />
  }

  if (isDiagramWindow) {
    return <DiagramApp />
  }

  if (isSettingsWindow) {
    return <SettingsWindowApp />
  }

  return <MainApp />
}
