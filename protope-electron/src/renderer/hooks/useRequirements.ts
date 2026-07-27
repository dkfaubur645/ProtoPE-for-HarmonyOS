import { useEffect, useRef } from 'react'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { loadRequirements, saveRequirements } from '@renderer/services/requirements/requirementsPersistence'

const SAVE_DEBOUNCE_MS = 500

export function useRequirements() {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const items = useRequirementsStore((s) => s.items)
  const projectPath = useRequirementsStore((s) => s.projectPath)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!rootPath) {
      useRequirementsStore.getState().clearProjectRequirements()
      usePreviewTabsStore.getState().reset()
      useAppStore.getState().resetProjectSession()
      return
    }

    const { projectPath: loadedFor } = useRequirementsStore.getState()
    if (loadedFor && pathsEqual(loadedFor, rootPath)) return

    let cancelled = false

    const run = async () => {
      const persisted = await loadRequirements(ipc, rootPath)
      if (cancelled) return
      useRequirementsStore.getState().hydrateProjectRequirements(rootPath, persisted)
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [ipc, rootPath])

  useEffect(() => {
    if (!rootPath) return
    if (!projectPath || !pathsEqual(projectPath, rootPath)) return
    if (!getProjectPermissions().canEdit) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      void saveRequirements(ipc, rootPath, items)
    }, SAVE_DEBOUNCE_MS)

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [ipc, rootPath, projectPath, items])
  return {}
}
