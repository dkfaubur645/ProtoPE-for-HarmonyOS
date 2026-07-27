import { useRef, useEffect, useCallback, useMemo } from 'react'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { randomUUID } from '@renderer/utils/id'
import { pathsEqual } from '@renderer/components/file-tree/tree-utils'
import { relativePagePathsEqual } from '@shared/requirements/pagePathMatch'
import { joinPath, normalizePath, resolveHtmlAssetPath } from '@shared/preview/resolveHtmlAssetPath'
import { getRequirementsForPreviewContext, requirementMatchesPreviewContext } from '@shared/requirements/utils'
import type { PreviewElementContext } from '@shared/preview/previewRuntime'
import type { RequirementItem } from '@shared/types/requirements'
import {
  EMPTY_PREVIEW_STORAGE,
  isPreviewStorageMessage,
  applyPreviewStorageMessage,
  type PreviewStorageState
} from '@shared/preview/previewStorage'
import { preparePreviewSrcDoc } from '@renderer/services/preview/preparePreviewSrcDoc'
import { isAllowedPreviewLocation, parsePreviewPageHref } from '@shared/preview/previewNavigation'
import { buildRequirementHighlightPayload } from '@renderer/services/requirements/requirementHighlight'
import { splitPreviewHref } from '@renderer/services/preview/previewPath'

interface PreviewFrameProps {
  html?: string | null
  previewPageUrl?: string | null
  htmlPath: string | null
  onElementContextMenu?: (element: PreviewElementContext, screenPosition: { x: number; y: number }) => void
  onElementSelect?: (element: PreviewElementContext) => void
  onRequirementOpen?: (requirementId: string, screenPosition: { x: number; y: number }) => void
  onRequirementDismiss?: () => void
  onPreviewBlankClick?: () => void
  activeRequirementBubbleId?: string | null
}

function postToPreviewIframe(
  iframe: HTMLIFrameElement | null,
  message: Record<string, unknown>
): void {
  iframe?.contentWindow?.postMessage(message, '*')
}

function schedulePreviewIframeMessages(send: () => void, delays = [0, 60, 200, 500, 1000]): () => void {
  const timers = delays.map((delay) => window.setTimeout(send, delay))
  return () => {
    for (const timer of timers) window.clearTimeout(timer)
  }
}

function resolveProjectRelativeHtmlPath(projectRoot: string, fileHref: string): string | null {
  let decodedHref = fileHref
  try {
    decodedHref = decodeURI(fileHref)
  } catch {
    decodedHref = fileHref
  }

  const normalizedHref = decodedHref.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalizedHref || !normalizedHref.toLowerCase().endsWith('.html')) return null

  const resolved = normalizePath(joinPath(projectRoot, normalizedHref))
  const root = normalizePath(projectRoot)
  if (resolved === root || resolved.startsWith(`${root}/`)) return resolved
  return null
}

export function PreviewFrame({
  html = null,
  previewPageUrl = null,
  htmlPath,
  onElementContextMenu,
  onElementSelect,
  onRequirementOpen,
  onRequirementDismiss,
  onPreviewBlankClick,
  activeRequirementBubbleId = null
}: PreviewFrameProps) {
  const ipc = useIPC()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const previewStorageRef = useRef<PreviewStorageState>({ ...EMPTY_PREVIEW_STORAGE })
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const highlightTarget = useRequirementsStore((s) => s.highlightTarget)
  const items = useRequirementsStore((s) => s.items)
  const activeViewTab = useAppStore((s) => s.activeViewTab)
  const activePreviewTabId = usePreviewTabsStore((s) => s.activeTabId)
  const previewTabs = usePreviewTabsStore((s) => s.tabs)
  const activePreviewTab = previewTabs.find((tab) => tab.id === activePreviewTabId) ?? null
  const isHtmlPreviewActive = !activePreviewTab || activePreviewTab.kind === 'html'
  const panelHighlightEnabled =
    isHtmlPreviewActive && activeViewTab === 'requirements'
  const previewKey = useAppStore((s) => s.previewKey)
  const previewRouteSuffix = useAppStore((s) => s.previewRouteSuffix)
  const previewModalSelector = useAppStore((s) => s.previewModalSelector)
  const previewViewContextKey = useAppStore((s) => s.previewViewContextKey)
  const requirementMarkersVisible = useAppStore((s) => s.requirementMarkersVisible)
  const selectElementMode = useAppStore((s) => s.selectElementMode)
  const onElementContextMenuRef = useRef(onElementContextMenu)
  const onElementSelectRef = useRef(onElementSelect)
  const onRequirementOpenRef = useRef(onRequirementOpen)
  const onRequirementDismissRef = useRef(onRequirementDismiss)
  const onPreviewBlankClickRef = useRef(onPreviewBlankClick)
  const activeViewTabRef = useRef(useAppStore.getState().activeViewTab)
  const panelHighlightEnabledRef = useRef(panelHighlightEnabled)
  const itemsRef = useRef(useRequirementsStore.getState().items)
  const htmlPathRef = useRef(htmlPath)
  const highlightTargetRef = useRef(highlightTarget)
  const loadedPreviewPathRef = useRef<string | null>(null)
  const loadedPreviewKeyRef = useRef<number>(-1)
  const highlightTimersRef = useRef<(() => void) | null>(null)
  const previewContextRef = useRef({ modal: null as string | null, view: null as string | null })
  const navigationSeqRef = useRef(0)

  const useHttpPreview = Boolean(previewPageUrl)

  const srcDoc = useMemo(() => {
    if (useHttpPreview || !html?.trim()) return ''
    return preparePreviewSrcDoc(html, previewStorageRef.current, previewRouteSuffix)
  }, [html, useHttpPreview, previewRouteSuffix])
  const srcDocRef = useRef(srcDoc)
  const handleNavigateRef = useRef<(href: string) => void>(() => {})

  useEffect(() => {
    srcDocRef.current = srcDoc
  }, [srcDoc])

  useEffect(() => {
    previewStorageRef.current = { ...EMPTY_PREVIEW_STORAGE }
  }, [rootPath])

  useEffect(() => {
    onElementContextMenuRef.current = onElementContextMenu
  }, [onElementContextMenu])

  useEffect(() => {
    onElementSelectRef.current = onElementSelect
  }, [onElementSelect])

  useEffect(() => {
    onRequirementOpenRef.current = onRequirementOpen
  }, [onRequirementOpen])

  useEffect(() => {
    onRequirementDismissRef.current = onRequirementDismiss
  }, [onRequirementDismiss])

  useEffect(() => {
    onPreviewBlankClickRef.current = onPreviewBlankClick
  }, [onPreviewBlankClick])

  useEffect(() => {
    activeViewTabRef.current = activeViewTab
  }, [activeViewTab])

  useEffect(() => {
    panelHighlightEnabledRef.current = panelHighlightEnabled
  }, [panelHighlightEnabled])

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    htmlPathRef.current = htmlPath
  }, [htmlPath])

  useEffect(() => {
    highlightTargetRef.current = highlightTarget
  }, [highlightTarget])

  const cancelHighlightTimers = useCallback(() => {
    highlightTimersRef.current?.()
    highlightTimersRef.current = null
  }, [])

  const pagePathsMatch = useCallback(
    (a: string | null | undefined, b: string | null | undefined) => {
      if (!a || !b || !rootPath) return false
      return relativePagePathsEqual(a, b, rootPath)
    },
    [rootPath]
  )

  const sendPreviewMode = useCallback(() => {
    postToPreviewIframe(iframeRef.current, {
      type: 'protope-set-preview-mode',
      mode: activeViewTab
    })
  }, [activeViewTab])

  const sendSelectElementMode = useCallback(() => {
    postToPreviewIframe(iframeRef.current, {
      type: 'protope-set-select-element',
      enabled: activeViewTab === 'create' && selectElementMode
    })
  }, [activeViewTab, selectElementMode])

  useEffect(() => {
    sendSelectElementMode()
  }, [sendSelectElementMode])

  const sendPreviewContextSync = useCallback(() => {
    postToPreviewIframe(iframeRef.current, { type: 'protope-sync-preview-context' })
  }, [])

  const sendRestorePreviewContext = useCallback(() => {
    const { previewModalSelector, previewViewContextKey } = useAppStore.getState()
    const modal = previewModalSelector?.trim() || null
    const viewKey = previewViewContextKey?.trim() || null

    if (!modal && !viewKey) {
      sendPreviewContextSync()
      return
    }

    postToPreviewIframe(iframeRef.current, {
      type: 'protope-restore-preview-context',
      modalContainerSelector: modal,
      viewContextKey: viewKey
    })
  }, [sendPreviewContextSync])

  const highlightRequirement = useCallback((item: RequirementItem, nameOverride?: string) => {
    postToPreviewIframe(iframeRef.current, {
      ...buildRequirementHighlightPayload(item),
      name: nameOverride ?? (item.name || '未命名需求')
    })
  }, [])

  const sendHighlight = useCallback(() => {
    if (!panelHighlightEnabledRef.current) return

    const target = highlightTargetRef.current
    const path = htmlPathRef.current
    if (!target || !path || !pagePathsMatch(path, target.pagePath)) return
    const loadedPath = loadedPreviewPathRef.current
    if (!loadedPath || !pagePathsMatch(path, loadedPath)) return

    const item = itemsRef.current.find((entry) => entry.id === target.id)
    const modal = useAppStore.getState().previewModalSelector
    const viewKey = useAppStore.getState().previewViewContextKey

    if (item && !requirementMatchesPreviewContext(item, modal, viewKey)) {
      return
    }

    postToPreviewIframe(iframeRef.current, {
      ...buildRequirementHighlightPayload(
        {
          selector: target.selector,
          name: item?.name || target.name || '未命名需求',
          targetType: target.targetType,
          modalContainerSelector:
            item?.modalContainerSelector ?? target.modalContainerSelector,
          openTriggerSelector: item?.openTriggerSelector ?? target.openTriggerSelector,
          viewContextKey: item?.viewContextKey ?? target.viewContextKey
        },
        target.requestId
      )
    })
  }, [pagePathsMatch])

  const scheduleRequirementHighlight = useCallback(() => {
    if (!panelHighlightEnabledRef.current) return

    const target = highlightTargetRef.current
    const path = htmlPathRef.current
    if (!target || !path || !pagePathsMatch(path, target.pagePath)) return
    const loadedPath = loadedPreviewPathRef.current
    if (!loadedPath || !pagePathsMatch(path, loadedPath)) return

    cancelHighlightTimers()
    highlightTimersRef.current = schedulePreviewIframeMessages(sendHighlight, [
      0, 150, 400, 800, 1400, 2200, 3200
    ])
  }, [cancelHighlightTimers, pagePathsMatch, sendHighlight])

  const sendClearHighlight = useCallback(() => {
    cancelHighlightTimers()
    postToPreviewIframe(iframeRef.current, { type: 'protope-clear-requirement-highlight' })
  }, [cancelHighlightTimers])

  const sendRequirementMarkers = useCallback(() => {
    if (activeViewTab !== 'preview' || !htmlPath || !rootPath || !requirementMarkersVisible) {
      postToPreviewIframe(iframeRef.current, { type: 'protope-clear-requirement-markers' })
      return
    }

    const markers = getRequirementsForPreviewContext(
      items,
      htmlPath,
      previewModalSelector,
      previewViewContextKey,
      (a, b) => relativePagePathsEqual(a, b, rootPath)
    )
      .filter(
        (item) =>
          item.targetScope === 'element' &&
          item.selector &&
          item.selector !== 'body'
      )
      .map((item) => ({
        id: item.id,
        selector: item.selector,
        name: item.name || '未命名需求',
        targetType: item.targetType
      }))

    postToPreviewIframe(iframeRef.current, {
      type: 'protope-set-requirement-markers',
      markers
    })
  }, [
    activeViewTab,
    htmlPath,
    items,
    previewModalSelector,
    previewViewContextKey,
    requirementMarkersVisible,
    rootPath
  ])

  useEffect(() => {
    if (isHtmlPreviewActive) return
    sendClearHighlight()
  }, [isHtmlPreviewActive, sendClearHighlight])

  useEffect(() => {
    if (activeViewTab !== 'preview') return
    if (activeRequirementBubbleId) return
    sendClearHighlight()
  }, [activeViewTab, activeRequirementBubbleId, sendClearHighlight])

  useEffect(() => {
    if (activeViewTab === 'requirements') return
    if (activeViewTab === 'preview') return
    sendClearHighlight()
  }, [activeViewTab, sendClearHighlight])

  useEffect(() => {
    loadedPreviewPathRef.current = null
    loadedPreviewKeyRef.current = -1
  }, [previewKey])

  useEffect(() => {
    if (activeViewTab !== 'requirements' && activeViewTab !== 'preview') return

    const prev = previewContextRef.current
    const modal = previewModalSelector?.trim() || null
    const view = previewViewContextKey?.trim() || null
    const contextChanged = prev.modal !== modal || prev.view !== view
    previewContextRef.current = { modal, view }

    if (contextChanged) {
      sendClearHighlight()
    }
  }, [previewModalSelector, previewViewContextKey, activeViewTab, sendClearHighlight])

  useEffect(() => {
    if (activeViewTab !== 'requirements' && activeViewTab !== 'preview') return
    if (!htmlPath) return
    sendClearHighlight()
  }, [htmlPath, activeViewTab, sendClearHighlight])

  useEffect(() => {
    sendPreviewMode()
    if (activeViewTab === 'requirements') {
      schedulePreviewIframeMessages(sendPreviewContextSync, [0, 150, 400])
    }
  }, [activeViewTab, sendPreviewMode, sendPreviewContextSync])

  useEffect(() => {
    const captureContext = () => {
      sendPreviewContextSync()
    }
    useAppStore.setState({ capturePreviewContext: captureContext })
    return () => {
      useAppStore.setState({ capturePreviewContext: null })
    }
  }, [sendPreviewContextSync])

  useEffect(() => {
    if (!panelHighlightEnabled) return
    if (!highlightTarget || !htmlPath) return
    if (!pagePathsMatch(htmlPath, highlightTarget.pagePath)) return
    scheduleRequirementHighlight()
  }, [panelHighlightEnabled, highlightTarget, htmlPath, pagePathsMatch, scheduleRequirementHighlight])

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const onLoad = () => {
      schedulePreviewIframeMessages(sendRequirementMarkers)
    }

    iframe.addEventListener('load', onLoad)
    const cancelScheduled = schedulePreviewIframeMessages(sendRequirementMarkers)

    return () => {
      iframe.removeEventListener('load', onLoad)
      cancelScheduled()
      postToPreviewIframe(iframe, { type: 'protope-clear-requirement-markers' })
    }
  }, [activeViewTab, htmlPath, html, items, requirementMarkersVisible, sendRequirementMarkers])

  const commitPreviewNavigation = useCallback(
    (href: string, options?: { showMissingToast?: boolean }) => {
      const rootPath = useFileTreeStore.getState().rootPath
      const baseHtmlPath = useAppStore.getState().previewHtmlPath ?? htmlPath
      if (!rootPath || !baseHtmlPath) return

      const target = splitPreviewHref(href)
      const resolved = resolveHtmlAssetPath(baseHtmlPath, rootPath, target.fileHref)
      if (!resolved || !resolved.toLowerCase().endsWith('.html')) return

      const store = useAppStore.getState()
      const sameFile = pathsEqual(resolved, store.previewHtmlPath ?? baseHtmlPath)
      const sameRoute = store.previewRouteSuffix === target.routeSuffix
      if (sameFile && sameRoute) return

      const requestId = ++navigationSeqRef.current
      store.setPreviewTarget(resolved, target.routeSuffix)
      usePreviewTabsStore.getState().openFile(resolved)
      store.refreshPreview()

      if (options?.showMissingToast) {
        void ipc.statPath(resolved).then((stat) => {
          if (requestId !== navigationSeqRef.current) return
          if (stat.success && stat.data?.isFile) return
          useAppStore.getState().setDemoToast({
            id: randomUUID(),
            title: '无法打开页面',
            message: '目标 HTML 文件不存在或无法访问'
          })
          setTimeout(() => useAppStore.getState().setDemoToast(null), 3000)
        })
      }
    },
    [htmlPath, ipc]
  )

  const syncPreviewPath = useCallback((href: string) => {
    const rootPath = useFileTreeStore.getState().rootPath
    if (!rootPath) return

    const target = splitPreviewHref(href)
    const resolved = resolveProjectRelativeHtmlPath(rootPath, target.fileHref)
    if (!resolved) return

    const store = useAppStore.getState()
    const sameFile = pathsEqual(resolved, store.previewHtmlPath ?? htmlPath ?? '')
    const sameRoute = store.previewRouteSuffix === target.routeSuffix
    if (sameFile && sameRoute) return

    store.setPreviewTarget(resolved, target.routeSuffix)
    usePreviewTabsStore.getState().openFile(resolved)
  }, [htmlPath])

  const handleNavigate = useCallback(
    (href: string) => {
      commitPreviewNavigation(href, { showMissingToast: true })
    },
    [commitPreviewNavigation]
  )

  useEffect(() => {
    handleNavigateRef.current = (href: string) => {
      handleNavigate(href)
    }
  }, [handleNavigate])

  const recoverPreviewFrame = useCallback(() => {
    const iframe = iframeRef.current
    const doc = srcDocRef.current
    if (!iframe || !doc) return
    iframe.srcdoc = doc
  }, [])

  const handlePreviewFrameLoad = useCallback(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    if (!useHttpPreview) {
      try {
        const locationHref = iframe.contentWindow?.location.href ?? ''
        if (!isAllowedPreviewLocation(locationHref)) {
          const target = parsePreviewPageHref(locationHref)
          if (target) handleNavigateRef.current(target)
          recoverPreviewFrame()
          return
        }
      } catch {
        // ignore
      }
    }

    if (htmlPathRef.current) {
      loadedPreviewPathRef.current = htmlPathRef.current
      loadedPreviewKeyRef.current = previewKey
    }
    schedulePreviewIframeMessages(sendPreviewMode)
    schedulePreviewIframeMessages(sendSelectElementMode)
    scheduleRequirementHighlight()
    schedulePreviewIframeMessages(sendRequirementMarkers)
    schedulePreviewIframeMessages(sendRestorePreviewContext, [0, 120, 350, 700])
    schedulePreviewIframeMessages(sendPreviewContextSync, [900, 1400])
  }, [
    previewKey,
    recoverPreviewFrame,
    sendPreviewMode,
    sendSelectElementMode,
    scheduleRequirementHighlight,
    sendRequirementMarkers,
    sendRestorePreviewContext,
    sendPreviewContextSync,
    useHttpPreview
  ])

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    if (useHttpPreview && !previewPageUrl) return
    if (!useHttpPreview && !srcDoc) return

    const loadSignature = `${previewKey}|${useHttpPreview ? previewPageUrl : 'srcdoc'}`
    if (loadedPreviewKeyRef.current === previewKey && iframe.dataset.protopeLoadSig === loadSignature) {
      return
    }

    iframe.dataset.protopeLoadSig = loadSignature

    if (useHttpPreview && previewPageUrl) {
      if (iframe.src !== previewPageUrl) {
        iframe.src = previewPageUrl
      }
    } else if (srcDoc) {
      iframe.srcdoc = srcDoc
    }
  }, [previewPageUrl, previewKey, srcDoc, useHttpPreview, handlePreviewFrameLoad])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const iframeWindow = iframeRef.current?.contentWindow
      if (!iframeWindow || event.source !== iframeWindow) return

      const data = event.data as {
        type?: string
        href?: string
        selector?: string
        tagName?: string
        label?: string
        outerHtml?: string
        clientX?: number
        clientY?: number
        requirementId?: string
        reason?: string
        requestId?: number
        modalContainerSelector?: string
        openTriggerSelector?: string
        viewContextKey?: string
      } | null

      if (!data?.type) return

      if (data.type === 'protope-preview-navigate' && data.href) {
        handleNavigate(data.href)
        return
      }

      if (data.type === 'protope-preview-page' && data.href) {
        syncPreviewPath(data.href)
        return
      }

      if (data.type === 'protope-preview-context') {
        const store = useAppStore.getState()
        const selector =
          typeof data.modalContainerSelector === 'string' && data.modalContainerSelector.trim()
            ? data.modalContainerSelector
            : null
        const viewKey =
          typeof data.viewContextKey === 'string' && data.viewContextKey.trim()
            ? data.viewContextKey
            : null
        store.setPreviewModalSelector(selector)
        store.setPreviewViewContextKey(viewKey)
        return
      }

      if (isPreviewStorageMessage(data)) {
        previewStorageRef.current = applyPreviewStorageMessage(previewStorageRef.current, data)
        return
      }

      if (data.type === 'protope-preview-external' && data.href) {
        window.open(data.href, '_blank', 'noopener,noreferrer')
        return
      }

      if (
        data.type === 'protope-preview-requirement-open' &&
        data.requirementId &&
        typeof data.clientX === 'number' &&
        typeof data.clientY === 'number'
      ) {
        const item = itemsRef.current.find((entry) => entry.id === data.requirementId)

        const iframe = iframeRef.current
        const rect = iframe?.getBoundingClientRect()
        onRequirementOpenRef.current?.(data.requirementId, {
          x: (rect?.left ?? 0) + data.clientX,
          y: (rect?.top ?? 0) + data.clientY
        })
        return
      }

      if (data.type === 'protope-preview-requirement-dismiss') {
        if (activeViewTabRef.current === 'preview') {
          sendClearHighlight()
        }
        onRequirementDismissRef.current?.()
        return
      }

      if (data.type === 'protope-preview-blank-click') {
        onPreviewBlankClickRef.current?.()
        return
      }

      if (data.type === 'protope-highlight-failed') {
        const target = highlightTargetRef.current
        if (!panelHighlightEnabledRef.current) return
        if (!target) return
        const currentPath = htmlPathRef.current
        const projectRoot = useFileTreeStore.getState().rootPath
        if (!currentPath || !projectRoot) return
        if (!relativePagePathsEqual(currentPath, target.pagePath, projectRoot)) return
        const loadedPath = loadedPreviewPathRef.current
        if (!loadedPath || !relativePagePathsEqual(currentPath, loadedPath, projectRoot)) return
        if (data.requestId != null && data.requestId !== target.requestId) return

        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '无法定位元素',
          message:
            data.reason === 'not-visible'
              ? '弹窗或元素不可见，可能页面结构已变更'
              : '未找到对应元素，可能页面结构已变更'
        })
        setTimeout(() => useAppStore.getState().setDemoToast(null), 3500)
        return
      }

      if (
        data.type === 'protope-preview-element-select' &&
        data.selector &&
        data.label != null
      ) {
        const detail = {
          selector: data.selector,
          tagName: data.tagName ?? 'element',
          label: data.label,
          outerHtml: data.outerHtml ?? '',
          clientX: data.clientX ?? 0,
          clientY: data.clientY ?? 0,
          modalContainerSelector:
            typeof data.modalContainerSelector === 'string'
              ? data.modalContainerSelector
              : undefined,
          openTriggerSelector:
            typeof data.openTriggerSelector === 'string' ? data.openTriggerSelector : undefined,
          viewContextKey:
            typeof data.viewContextKey === 'string' ? data.viewContextKey : undefined
        }
        onElementSelectRef.current?.(detail)
        return
      }

      if (
        data.type === 'protope-preview-element-menu' &&
        data.selector &&
        data.label != null &&
        typeof data.clientX === 'number' &&
        typeof data.clientY === 'number'
      ) {
        const iframe = iframeRef.current
        const rect = iframe?.getBoundingClientRect()
        const screenX = (rect?.left ?? 0) + data.clientX
        const screenY = (rect?.top ?? 0) + data.clientY

        onElementContextMenuRef.current?.(
          {
            selector: data.selector,
            tagName: data.tagName ?? 'element',
            label: data.label,
            outerHtml: data.outerHtml ?? '',
            clientX: data.clientX,
            clientY: data.clientY,
            modalContainerSelector:
              typeof data.modalContainerSelector === 'string'
                ? data.modalContainerSelector
                : undefined,
            openTriggerSelector:
              typeof data.openTriggerSelector === 'string' ? data.openTriggerSelector : undefined,
            viewContextKey:
              typeof data.viewContextKey === 'string' ? data.viewContextKey : undefined
          },
          { x: screenX, y: screenY }
        )
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [handleNavigate, syncPreviewPath, highlightRequirement, sendClearHighlight])

  return (
    <iframe
      ref={iframeRef}
      {...(useHttpPreview ? {} : { srcDoc: srcDoc || undefined })}
      sandbox={
        useHttpPreview
          ? 'allow-scripts allow-same-origin allow-forms allow-modals allow-popups'
          : 'allow-scripts allow-forms allow-modals allow-popups'
      }
      className="w-full h-full border-0 bg-white"
      title="Prototype Preview"
      onLoad={handlePreviewFrameLoad}
    />
  )
}
