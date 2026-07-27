import { useCallback } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore, type ViewTab } from '@renderer/stores/useAppStore'
import { useFileTree } from '@renderer/hooks/useFileTree'
import { useEditor } from '@renderer/hooks/useEditor'
import { createAgentContext } from '@renderer/agents'
import type { ProtopeExportMode } from '@shared/types/protopePackage'
import type { ProjectMeta } from '@shared/types/project'
import type { TemplateLibraryItem } from '@shared/types/template'
import { resetWorkspaceState } from '@renderer/services/project/resetWorkspaceState'

async function openDefaultEditorFiles(
  openFile: ReturnType<typeof useEditor>['openFile'],
  projectPath: string
): Promise<void> {
  for (const filename of ['index.html', 'styles.css', 'script.js']) {
    const filePath = projectPath.includes('\\')
      ? `${projectPath}\\${filename}`
      : `${projectPath}/${filename}`
    await openFile(filePath, { showPanel: false })
  }
}

export function useHomeActions() {
  const ipc = useIPC()
  const { setDemoToast, setLoading } = useAppStore()
  const { openProject } = useFileTree()
  const { openFile } = useEditor()

  const showDemoResult = useCallback(
    (title: string, message: string) => {
      setDemoToast({ id: String(Date.now()), title, message })
      setTimeout(() => setDemoToast(null), 4000)
    },
    [setDemoToast]
  )

  const ensureWorkspaceWindowExpanded = useCallback(async () => {
    const isMaximized = await ipc.isMaximized()
    if (!isMaximized) {
      ipc.maximize()
    }
  }, [ipc])

  const openProjectWorkspace = useCallback(
    async (
      workspacePath: string,
      name: string,
      options: {
        initialTab: ViewTab
        openEditorFiles: boolean
        documentPath?: string | null
        exportMode?: ProtopeExportMode
      }
    ) => {
      useAppStore.getState().setProjectDocument(
        options.documentPath ?? null,
        options.exportMode ?? null
      )
      await openProject(workspacePath, { initialTab: options.initialTab })
      useAppStore.getState().setProjectName(name)

      if (options.openEditorFiles) {
        await openDefaultEditorFiles(openFile, workspacePath)
      }

      await ensureWorkspaceWindowExpanded()
    },
    [openProject, openFile, ensureWorkspaceWindowExpanded]
  )

  const openProjectFromDocument = useCallback(
    async (
      workspacePath: string,
      name: string,
      exportMode: ProtopeExportMode,
      documentPath?: string | null
    ) => {
      resetWorkspaceState()
      const initialTab: ViewTab = exportMode === 'edit' ? 'create' : 'preview'
      await openProjectWorkspace(workspacePath, name, {
        initialTab,
        openEditorFiles: exportMode === 'edit',
        documentPath: documentPath ?? null,
        exportMode
      })
    },
    [openProjectWorkspace]
  )

  const handleNewProject = useCallback(async () => {
    setLoading(true)
    try {
      const result = await ipc.createProjectInDirectory()
      if (result.success && result.data) {
        await openProjectWorkspace(result.data.path, result.data.name, {
          initialTab: 'create',
          openEditorFiles: true,
          documentPath: null,
          exportMode: 'edit'
        })
        createAgentContext('new-project', { path: result.data.path })
        showDemoResult('项目已创建', '保存时将选择 .protope 文件位置')
      }
    } finally {
      setLoading(false)
    }
  }, [ipc, setLoading, openProjectWorkspace, showDemoResult])

  const handleOpenProject = useCallback(async () => {
    setLoading(true)
    try {
      const result = await ipc.openProject()
      if (result.success && result.data) {
        const { meta, exportMode } = result.data
        await openProjectFromDocument(meta.path, meta.name, exportMode, meta.documentPath)
        createAgentContext('open-project', { path: meta.path })
        showDemoResult('项目已打开', meta.documentPath ?? meta.name)
      } else if (result.error && result.error !== '已取消') {
        showDemoResult('打开失败', result.error)
      }
    } finally {
      setLoading(false)
    }
  }, [ipc, setLoading, openProjectFromDocument, showDemoResult])

  const handleOpenRecentProject = useCallback(
    async (project: ProjectMeta) => {
      setLoading(true)
      try {
        const documentPath = project.documentPath ?? project.path
        const result = await ipc.openProject(documentPath)
        if (result.success && result.data) {
          const { meta, exportMode } = result.data
          await openProjectFromDocument(meta.path, meta.name, exportMode, meta.documentPath)
          createAgentContext('open-project', { path: meta.path })
          showDemoResult('项目已打开', meta.documentPath ?? meta.name)
        } else if (result.error && result.error !== '已取消') {
          showDemoResult('打开失败', result.error)
        }
      } catch (err) {
        showDemoResult('打开失败', String(err))
      } finally {
        setLoading(false)
      }
    },
    [ipc, setLoading, openProjectFromDocument, showDemoResult]
  )

  const handleExpertChat = useCallback(async () => {
    const result = await ipc.createExpertChatWindow()
    if (!result.success && result.error) {
      showDemoResult('打开失败', result.error)
    }
  }, [ipc, showDemoResult])

  const handleCreateDiagram = useCallback(async () => {
    const result = await ipc.createDiagramWindow()
    if (!result.success && result.error) {
      showDemoResult('创建图表', result.error)
    }
  }, [ipc, showDemoResult])

  const handleHelpManual = useCallback(async () => {
    const result = await ipc.createHelpManualWindow()
    if (!result.success && result.error) {
      showDemoResult('打开失败', result.error)
    }
  }, [ipc, showDemoResult])

  const handleOpenSettings = useCallback(() => {
    useAppStore.getState().setSettingsOpen(true, 'general')
  }, [])

  const handleOpenTemplateSettings = useCallback(() => {
    useAppStore.getState().setSettingsOpen(true, 'templates')
  }, [])

  const handleTemplateAction = useCallback(
    async (action: 'open' | 'delete', template: TemplateLibraryItem) => {
      if (action === 'delete') {
        const result = await ipc.removeTemplate(template.id)
        if (result.success) {
          showDemoResult('模板已删除', template.name)
        } else if (result.error) {
          showDemoResult('删除失败', result.error)
        }
        return
      }

      setLoading(true)
      try {
        const result = await ipc.createProjectFromTemplate(template.filePath)
        if (result.success && result.data) {
          const { meta, exportMode } = result.data
          await openProjectFromDocument(meta.path, meta.name, exportMode, null)
          createAgentContext('new-project', { path: meta.path })
          showDemoResult('已基于模板创建原型', '模板文件不会被修改，请保存到你的本地路径')
        } else if (result.error && result.error !== '已取消') {
          showDemoResult('打开失败', result.error)
        }
      } finally {
        setLoading(false)
      }
    },
    [ipc, setLoading, openProjectFromDocument, showDemoResult]
  )

  return {
    handleNewProject,
    handleOpenProject,
    handleOpenRecentProject,
    handleExpertChat,
    handleCreateDiagram,
    handleHelpManual,
    handleOpenSettings,
    handleOpenTemplateSettings,
    handleTemplateAction,
    openProjectFromDocument
  }
}
