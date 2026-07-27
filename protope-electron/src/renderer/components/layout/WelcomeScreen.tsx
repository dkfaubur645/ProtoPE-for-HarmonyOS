import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useProjectStore } from '@renderer/stores/useProjectStore'
import { useProject } from '@renderer/hooks/useProject'
import { Button } from '@renderer/components/ui/Button'
import { useIPC } from '@renderer/hooks/useIPC'

export function WelcomeScreen() {
  const { recentProjects } = useProjectStore()
  const { createProject, openProject, loadRecentProjects } = useProject()
  const api = useIPC()

  useEffect(() => {
    loadRecentProjects()
  }, [loadRecentProjects])

  const handleNew = async () => {
    const dirResult = await api.openDirectory()
    if (!dirResult.success || !dirResult.data) return
    await createProject(`prototype-${Date.now()}`, dirResult.data)
  }

  const handleOpen = async () => {
    const dirResult = await api.openDirectory()
    if (!dirResult.success || !dirResult.data) return
    await openProject(dirResult.data)
  }

  return (
    <div className="flex flex-col items-center justify-center h-full p-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center max-w-md"
      >
        <motion.div
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
          className="text-5xl mb-6"
        >
          ✦
        </motion.div>
        <h1 className="text-2xl font-semibold tracking-tight mb-2">ProtoPE</h1>
        <p className="text-sm text-foreground-muted mb-8">
          AI-powered prototype design tool. Describe your idea, get production-ready HTML/CSS/JS.
        </p>

        <div className="flex items-center gap-3 justify-center mb-10">
          <Button variant="primary" onClick={handleNew}>
            New Project
          </Button>
          <Button variant="secondary" onClick={handleOpen}>
            Open Project
          </Button>
        </div>

        {recentProjects.length > 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-left"
          >
            <p className="text-xs text-foreground-subtle uppercase tracking-wider mb-3">
              Recent Projects
            </p>
            <div className="space-y-1">
              {recentProjects.map((project) => (
                <motion.button
                  key={project.id}
                  whileHover={{ x: 4 }}
                  onClick={() => openProject(project.path)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg
                             text-left text-sm text-foreground-muted
                             hover:bg-border-subtle hover:text-foreground transition-colors"
                >
                  <span>📁</span>
                  <div className="flex-1 min-w-0">
                    <p className="truncate font-medium">{project.name}</p>
                    <p className="text-[10px] text-foreground-subtle truncate">{project.path}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : null}
      </motion.div>
    </div>
  )
}
