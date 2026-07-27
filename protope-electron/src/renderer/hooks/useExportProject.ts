import { useCallback, useRef, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useEditor } from '@renderer/hooks/useEditor'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAIConfigStore } from '@renderer/stores/useAIConfigStore'
import { persistProjectWorkspace } from '@renderer/services/project/persistProjectWorkspace'
import { loadProjectWebFiles } from '@renderer/services/ai/projectContext'
import { getProjectPermissions } from '@renderer/hooks/useProjectPermissions'
import { randomUUID } from '@renderer/utils/id'
import type { ProtopeExportMode } from '@shared/types/protopePackage'
import type { ProtopeTemplateMetadata } from '@shared/types/template'
import type { ExportProjectConfirmPayload } from '@renderer/components/export/ExportProjectDialog'

function showExportToast(title: string, message: string, timeout = 4000) {
  useAppStore.getState().setDemoToast({
    id: randomUUID(),
    title,
    message
  })
  setTimeout(() => useAppStore.getState().setDemoToast(null), timeout)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export function useExportProject() {
  const ipc = useIPC()
  const { saveFile } = useEditor()
  const exportDialogOpen = useAppStore((s) => s.exportDialogOpen)
  const setExportDialogOpen = useAppStore((s) => s.setExportDialogOpen)
  const [exporting, setExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [exportProgressLabel, setExportProgressLabel] = useState('')
  const progressTimerRef = useRef<number | null>(null)

  const clearProgressTimer = useCallback(() => {
    if (progressTimerRef.current === null) return
    window.clearInterval(progressTimerRef.current)
    progressTimerRef.current = null
  }, [])

  const setTemplateProgress = useCallback(
    (value: number, label: string) => {
      clearProgressTimer()
      setExportProgress(Math.max(0, Math.min(100, value)))
      setExportProgressLabel(label)
    },
    [clearProgressTimer]
  )

  const startEstimatedProgress = useCallback(
    (from: number, to: number, label: string) => {
      clearProgressTimer()
      setExportProgress(from)
      setExportProgressLabel(label)
      progressTimerRef.current = window.setInterval(() => {
        setExportProgress((current) => {
          if (current >= to) return current
          const step = current < 60 ? 2 : 1
          return Math.min(to, current + step)
        })
      }, 260)
    },
    [clearProgressTimer]
  )

  const requestExport = useCallback(() => {
    const rootPath = useFileTreeStore.getState().rootPath
    if (!rootPath) {
      showExportToast('无法导出', '请先打开一个项目', 3000)
      return
    }
    if (!getProjectPermissions().canEdit) {
      showExportToast('无法导出', getProjectPermissions().readOnlyMessage, 3000)
      return
    }
    setExportProgress(0)
    setExportProgressLabel('')
    setExporting(false)
    setExportDialogOpen(true)
  }, [setExportDialogOpen])

  const cancelExport = useCallback(() => {
    if (exporting) return
    setExportDialogOpen(false)
  }, [exporting, setExportDialogOpen])

  const buildTemplateMetadata = useCallback(
    async (
      rootPath: string,
      payload: ExportProjectConfirmPayload
    ): Promise<ProtopeTemplateMetadata | null> => {
      if (payload.mode !== 'template') return null
      const templateName = payload.templateName?.trim()
      if (!templateName) {
        throw new Error('模板名称不能为空')
      }

      setTemplateProgress(8, '正在保存当前工作区…')
      await persistProjectWorkspace(ipc, saveFile)

      setTemplateProgress(18, '正在读取项目文件…')
      const projectFiles = await loadProjectWebFiles(ipc, rootPath)
      if (projectFiles.length === 0) {
        throw new Error('当前项目没有可用于分析的 HTML/CSS/JS 文件')
      }

      setTemplateProgress(32, '正在检查 AI 模型配置…')
      const aiConfig = useAIConfigStore.getState()
      const apiKey = aiConfig.getApiKey(aiConfig.provider)
      if (aiConfig.requiresApiKey(aiConfig.provider) && !apiKey.trim()) {
        throw new Error('当前 AI 模型未配置 API Key，无法生成模板设计风格摘要')
      }

      startEstimatedProgress(40, 88, '正在生成模板设计风格摘要…')
      const summaryResult = await ipc.summarizeTemplateStyle({
        templateName,
        description: payload.templateDescription,
        provider: aiConfig.provider,
        model: aiConfig.model,
        apiKey,
        baseURL: aiConfig.getBaseURL(aiConfig.provider),
        projectFiles
      })
      clearProgressTimer()

      if (!summaryResult.success || !summaryResult.data?.styleSummary) {
        throw new Error(summaryResult.error || '生成模板设计风格摘要失败')
      }

      setTemplateProgress(92, '正在准备模板元数据…')
      await wait(260)

      return {
        name: templateName,
        description: payload.templateDescription,
        styleSummary: summaryResult.data.styleSummary,
        createdAt: new Date().toISOString()
      }
    },
    [clearProgressTimer, ipc, saveFile, setTemplateProgress, startEstimatedProgress]
  )

  const executeExport = useCallback(
    async (payload: ExportProjectConfirmPayload) => {
      const rootPath = useFileTreeStore.getState().rootPath
      if (!rootPath) return

      const isTemplateExport = payload.mode === 'template'
      if (!isTemplateExport) {
        setExportDialogOpen(false)
      }
      setExporting(isTemplateExport)
      useAppStore.getState().setLoading(true)

      try {
        let template: ProtopeTemplateMetadata | null = null
        if (isTemplateExport) {
          setTemplateProgress(0, '正在准备导出模板…')
          template = await buildTemplateMetadata(rootPath, payload)
          setTemplateProgress(100, '模板准备完成，正在打开保存路径…')
          await wait(450)
        } else {
          await persistProjectWorkspace(ipc, saveFile)
        }

        const result = await ipc.exportProject({
          mode: payload.mode,
          ...(template ? { template } : {})
        })

        if (result.success && result.data) {
          if (payload.mode !== 'template') {
            useAppStore.getState().setProjectDocument(result.data.exportPath, payload.mode as ProtopeExportMode)
          }
          setExportDialogOpen(false)
          showExportToast('导出成功', result.data.exportPath)
        } else if (result.error && result.error !== '已取消') {
          showExportToast('导出失败', result.error)
        }
      } catch (err) {
        showExportToast('导出失败', err instanceof Error ? err.message : String(err))
      } finally {
        clearProgressTimer()
        setExporting(false)
        useAppStore.getState().setLoading(false)
      }
    },
    [buildTemplateMetadata, clearProgressTimer, ipc, saveFile, setExportDialogOpen, setTemplateProgress]
  )

  return {
    exportDialogOpen,
    exportProgress,
    exportProgressLabel,
    exporting,
    requestExport,
    cancelExport,
    executeExport
  }
}
