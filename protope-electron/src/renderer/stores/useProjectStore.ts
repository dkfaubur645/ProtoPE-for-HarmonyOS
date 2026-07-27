import { create } from 'zustand'
import type { ProjectMeta, FileNode } from '@shared/types/project'

interface ProjectState {
  currentProject: ProjectMeta | null
  fileTree: FileNode[]
  recentProjects: ProjectMeta[]
  isLoading: boolean

  setCurrentProject: (project: ProjectMeta | null) => void
  setFileTree: (tree: FileNode[]) => void
  setRecentProjects: (projects: ProjectMeta[]) => void
  setLoading: (loading: boolean) => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  currentProject: null,
  fileTree: [],
  recentProjects: [],
  isLoading: false,

  setCurrentProject: (project) => set({ currentProject: project }),
  setFileTree: (tree) => set({ fileTree: tree }),
  setRecentProjects: (projects) => set({ recentProjects: projects }),
  setLoading: (loading) => set({ isLoading: loading })
}))
