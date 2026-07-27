import { motion } from 'framer-motion'
import { useProjectStore } from '@renderer/stores/useProjectStore'
import { useProject } from '@renderer/hooks/useProject'
import { FileTree } from '@renderer/components/file-tree/FileTree'
import { Button } from '@renderer/components/ui/Button'
import { useIPC } from '@renderer/hooks/useIPC'

export function Sidebar() {
  const { fileTree, currentProject } = useProjectStore()
  const { createProject, openProject } = useProject()
  const api = useIPC()

  const handleNewProject = async () => {
    const dirResult = await api.openDirectory()
    if (!dirResult.success || !dirResult.data) return

    const name = `prototype-${Date.now()}`
    await createProject(name, dirResult.data)
  }

  const handleOpenProject = async () => {
    const dirResult = await api.openDirectory()
    if (!dirResult.success || !dirResult.data) return
    await openProject(dirResult.data)
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="p-3 space-y-2 border-b border-border-subtle">
        <Button variant="primary" size="sm" className="w-full" onClick={handleNewProject}>
          New Project
        </Button>
        <Button variant="secondary" size="sm" className="w-full" onClick={handleOpenProject}>
          Open Project
        </Button>
      </div>

      {currentProject ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="px-3 py-2 border-b border-border-subtle"
        >
          <p className="text-xs text-foreground-muted truncate">{currentProject.name}</p>
        </motion.div>
      ) : null}

      <div className="flex-1 overflow-y-auto">
        {fileTree.length > 0 ? (
          <FileTree nodes={fileTree} />
        ) : (
          <div className="p-4 text-center">
            <p className="text-xs text-foreground-subtle">No project open</p>
          </div>
        )}
      </div>
    </div>
  )
}
