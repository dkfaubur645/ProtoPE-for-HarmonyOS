import { useEffect, useMemo, useRef, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { buildHtmlPreviewDocument } from '@renderer/services/preview/buildHtmlPreview'
import { resolveEffectivePreviewHtmlPath, toProjectRelativePath } from '@renderer/services/preview/previewPath'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { ensurePreviewPageSync } from '@shared/preview/preparePreviewHttpPage'

/** Preview rebuilds only on path change or explicit refreshPreview() — not on every editor keystroke. */
export function useHtmlPreview() {
  const ipc = useIPC()
  const previewHtmlPath = useAppStore((s) => s.previewHtmlPath)
  const previewRouteSuffix = useAppStore((s) => s.previewRouteSuffix)
  const previewKey = useAppStore((s) => s.previewKey)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)
  const rootPath = useFileTreeStore((s) => s.rootPath)

  const { info, loading: serverLoading, setOverride, clearOverrides, getPageUrl } =
    usePreviewServer(rootPath)

  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [previewPageUrl, setPreviewPageUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasContentRef = useRef(false)
  const tabsRef = useRef(tabs)

  useEffect(() => {
    tabsRef.current = tabs
  }, [tabs])

  const effectiveHtmlPath = useMemo(
    () => resolveEffectivePreviewHtmlPath(previewHtmlPath),
    [previewHtmlPath, activeTabId, tabs]
  )

  useEffect(() => {
    if (!effectiveHtmlPath || !rootPath) {
      setPreviewHtml(null)
      setPreviewPageUrl(null)
      setLoading(false)
      setError(null)
      hasContentRef.current = false
      return
    }

    let cancelled = false

    const run = async () => {
      if (!hasContentRef.current) {
        setLoading(true)
      }
      setError(null)

      try {
        const readFile = async (path: string): Promise<string | null> => {
          const openTab = useEditorStore.getState().tabs.find((t) => t.path === path)
          if (openTab?.isDirty) return openTab.content

          const result = await ipc.readFile(path)
          return result.success && result.data ? result.data.content : null
        }

        const fetchExternal = async (url: string): Promise<string | null> => {
          const result = await ipc.fetchExternalUrl(url)
          if (!result.success || !result.data?.content) return null
          return result.data.content
        }

        const fetchExternalBinary = async (url: string) => {
          const result = await ipc.fetchExternalUrl(url)
          if (!result.success || !result.data?.base64) return null
          return {
            base64: result.data.base64,
            contentType: result.data.contentType ?? ''
          }
        }

        const readBinary = async (path: string) => {
          const result = await ipc.readBinaryFile(path)
          if (!result.success || !result.data) return null
          return {
            base64: result.data.base64,
            contentType: result.data.contentType
          }
        }

        const currentTabs = tabsRef.current

        if (info) {
          await clearOverrides()

          const webTabs = currentTabs.filter((tab) => {
            const ext = tab.name.split('.').pop()?.toLowerCase()
            return (ext === 'html' || ext === 'css' || ext === 'js') && (tab.isDirty || tab.isStreamingFromAI)
          })

          for (const tab of webTabs) {
            const relativePath = toProjectRelativePath(rootPath, tab.path)
            const ext = tab.name.split('.').pop()?.toLowerCase()

            if (ext === 'html') {
              const built = await buildHtmlPreviewDocument({
                htmlPath: tab.path,
                htmlContent: tab.content,
                projectRoot: rootPath,
                readFile,
                readBinary,
                fetchExternal,
                fetchExternalBinary
              })
              await setOverride(relativePath, ensurePreviewPageSync(built))
            } else {
              await setOverride(relativePath, tab.content)
            }
          }

          const pageUrl = getPageUrl(effectiveHtmlPath, previewKey, previewRouteSuffix)
          if (!pageUrl) {
            throw new Error('无法构建预览地址')
          }

          if (!cancelled) {
            setPreviewPageUrl(pageUrl)
            setPreviewHtml(null)
            hasContentRef.current = true
            setLoading(false)
          }
          return
        }

        const htmlTab = currentTabs.find((t) => t.path === effectiveHtmlPath)
        let htmlContent = htmlTab?.isDirty ? htmlTab.content : undefined

        if (htmlContent === undefined) {
          const result = await ipc.readFile(effectiveHtmlPath)
          if (!result.success || !result.data) {
            throw new Error(result.error ?? '无法读取 HTML 文件')
          }
          htmlContent = result.data.content
        }

        const built = await buildHtmlPreviewDocument({
          htmlPath: effectiveHtmlPath,
          htmlContent,
          projectRoot: rootPath,
          readFile,
          readBinary,
          fetchExternal,
          fetchExternalBinary
        })

        if (!cancelled) {
          setPreviewHtml(built)
          setPreviewPageUrl(null)
          hasContentRef.current = true
          setLoading(false)
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewHtml(null)
          setPreviewPageUrl(null)
          hasContentRef.current = false
          setError(err instanceof Error ? err.message : '预览构建失败')
          setLoading(false)
        }
      }
    }

    void run()

    return () => {
      cancelled = true
    }
  }, [
    effectiveHtmlPath,
    rootPath,
    previewKey,
    previewRouteSuffix,
    ipc,
    info,
    clearOverrides,
    setOverride,
    getPageUrl
  ])

  return {
    previewHtml,
    previewPageUrl,
    loading: loading || serverLoading,
    error,
    previewHtmlPath: effectiveHtmlPath,
    previewServerActive: Boolean(info)
  }
}
