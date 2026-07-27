import { useCallback, useEffect, useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import type { PreviewServerInfo } from '@shared/types/previewServer'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'

export function usePreviewServer(projectRoot: string | null) {
  const ipc = useIPC()
  const [info, setInfo] = useState<PreviewServerInfo | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!projectRoot) {
      setInfo(null)
      return
    }

    let cancelled = false
    setLoading(true)

    void (async () => {
      const existing = await ipc.previewServerGetInfo()
      if (cancelled) return

      if (
        existing.success &&
        existing.data &&
        existing.data.projectRoot === projectRoot
      ) {
        setInfo(existing.data)
        setLoading(false)
        return
      }

      const started = await ipc.previewServerStart(projectRoot)
      if (cancelled) return
      if (started.success && started.data) {
        setInfo(started.data)
      } else {
        setInfo(null)
      }
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [projectRoot, ipc])

  const setOverride = useCallback(
    async (relativePath: string, content: string | null) => {
      await ipc.previewServerSetOverride({ relativePath, content })
    },
    [ipc]
  )

  const clearOverrides = useCallback(async () => {
    await ipc.previewServerClearOverrides()
  }, [ipc])

  const getPageUrl = useCallback(
    (absoluteHtmlPath: string | null, reloadToken?: number, routeSuffix = '') => {
      if (!info || !projectRoot || !absoluteHtmlPath) return null
      return buildPreviewPageUrl(info.baseUrl, projectRoot, absoluteHtmlPath, reloadToken, routeSuffix)
    },
    [info, projectRoot]
  )

  return {
    info,
    loading,
    setOverride,
    clearOverrides,
    getPageUrl
  }
}
