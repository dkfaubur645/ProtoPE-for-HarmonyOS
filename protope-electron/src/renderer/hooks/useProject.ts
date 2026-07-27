import { useCallback } from 'react'
import { useIPC } from './useIPC'
import { useProjectStore } from '@renderer/stores/useProjectStore'
import { useEditorStore, createTabFromFile } from '@renderer/stores/useEditorStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import type { GeneratedFile } from '@shared/types/ai'

export function useProject() {
  const api = useIPC()
  const {
    currentProject,
    setCurrentProject,
    setFileTree,
    setRecentProjects,
    setLoading
  } = useProjectStore()
  const { openTab } = useEditorStore()

  const refreshTree = useCallback(async () => {
    const result = await api.getProjectTree()
    if (result.success && result.data) {
      setFileTree(result.data.nodes)
    }
  }, [api, setFileTree])

  const loadRecentProjects = useCallback(async () => {
    const result = await api.getRecentProjects()
    if (result.success && result.data) {
      setRecentProjects(result.data)
    }
  }, [api, setRecentProjects])

  const createProject = useCallback(async (name: string, directory: string) => {
    setLoading(true)
    try {
      const result = await api.createProject({ name, directory })
      if (result.success && result.data) {
        setCurrentProject(result.data)
        await refreshTree()
        await openDefaultFiles(result.data.path)
      }
      return result
    } finally {
      setLoading(false)
    }
  }, [api, setCurrentProject, setLoading, refreshTree])

  const openProject = useCallback(async (path: string) => {
    setLoading(true)
    try {
      const result = await api.openProject({ path })
      if (result.success && result.data) {
        setCurrentProject(result.data)
        await refreshTree()
      }
      return result
    } finally {
      setLoading(false)
    }
  }, [api, setCurrentProject, setLoading, refreshTree])

  const openFile = useCallback(async (filePath: string) => {
    const result = await api.readFile(filePath)
    if (result.success && result.data) {
      openTab(createTabFromFile(result.data.path, result.data.content))
    }
  }, [api, openTab])

  const saveActiveFile = useCallback(async () => {
    const tab = useEditorStore.getState().getActiveTab()
    if (!tab) return

    const result = await api.writeFile({ path: tab.path, content: tab.content })
    if (result.success) {
      useEditorStore.getState().markTabClean(tab.id)
      useAppStore.getState().refreshPreview()
    }
  }, [api])

  const applyGeneratedFiles = useCallback(async (files: GeneratedFile[]) => {
    if (!currentProject) return

    for (const file of files) {
      const fullPath = `${currentProject.path}/${file.path}`
      await api.writeFile({ path: fullPath, content: file.content })
    }

    await refreshTree()
    useAppStore.getState().refreshPreview()

    for (const file of files) {
      const fullPath = `${currentProject.path}/${file.path}`
      await openFile(fullPath)
    }
  }, [api, currentProject, refreshTree, openFile])

  const openDefaultFiles = async (projectPath: string) => {
    for (const filename of ['index.html', 'styles.css', 'script.js']) {
      const filePath = `${projectPath}/${filename}`
      const result = await api.readFile(filePath)
      if (result.success && result.data) {
        openTab(createTabFromFile(result.data.path, result.data.content))
      }
    }
  }

  return {
    currentProject,
    createProject,
    openProject,
    openFile,
    saveActiveFile,
    applyGeneratedFiles,
    refreshTree,
    loadRecentProjects
  }
}
