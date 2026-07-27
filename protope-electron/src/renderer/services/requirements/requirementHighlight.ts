import { useAppStore } from '@renderer/stores/useAppStore'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { useRequirementsStore } from '@renderer/stores/useRequirementsStore'
import { usePreviewTabsStore } from '@renderer/stores/usePreviewTabsStore'
import { resolveEffectivePreviewHtmlPath } from '@renderer/services/preview/previewPath'
import {
  relativePagePathsEqual,
  resolveRequirementPagePath
} from '@shared/requirements/pagePathMatch'
import type { RequirementHighlightPayload } from '@shared/preview/previewRuntime'
import type { RequirementItem } from '@shared/types/requirements'

/** Requirement DOM highlights only apply when the active preview tab is HTML. */
export function isHtmlPreviewActive(): boolean {
  const { tabs, activeTabId } = usePreviewTabsStore.getState()
  if (tabs.length === 0) return true
  const active = tabs.find((tab) => tab.id === activeTabId)
  return !active || active.kind === 'html'
}

export function buildRequirementHighlightPayload(
  item: Pick<
    RequirementItem,
    | 'selector'
    | 'name'
    | 'targetType'
    | 'modalContainerSelector'
    | 'openTriggerSelector'
    | 'viewContextKey'
  >,
  requestId?: number
): RequirementHighlightPayload & { type: 'protope-highlight-requirement' } {
  return {
    type: 'protope-highlight-requirement',
    selector: item.selector,
    name: item.name || '未命名需求',
    targetType: item.targetType,
    modalContainerSelector: item.modalContainerSelector,
    openTriggerSelector: item.openTriggerSelector,
    viewContextKey: item.viewContextKey,
    requestId
  }
}

export function focusRequirementInPreview(
  item: RequirementItem,
  options?: { allowNavigation?: boolean }
): void {
  if (useAppStore.getState().exportMode === 'preview') {
    return
  }

  if (!isHtmlPreviewActive()) {
    clearRequirementPreviewHighlight()
    return
  }

  const allowNavigation = options?.allowNavigation ?? true
  const projectRoot =
    useRequirementsStore.getState().projectPath ?? useFileTreeStore.getState().rootPath
  if (!projectRoot) return

  const tree = useFileTreeStore.getState().tree
  const targetPath = resolveRequirementPagePath(item.pagePath, projectRoot, tree)

  const { previewHtmlPath, refreshPreview } = useAppStore.getState()

  const currentPath = resolveEffectivePreviewHtmlPath(previewHtmlPath)
  const needsPageChange =
    allowNavigation &&
    (!currentPath || !relativePagePathsEqual(currentPath, targetPath, projectRoot))

  if (needsPageChange) {
    useAppStore.getState().setPreviewTarget(targetPath, '')
    refreshPreview()
  }

  useRequirementsStore.getState().setHighlightTarget({
    id: item.id,
    pagePath: targetPath,
    selector: item.selector,
    name: item.name || '未命名需求',
    targetType: item.targetType,
    modalContainerSelector: item.modalContainerSelector,
    openTriggerSelector: item.openTriggerSelector,
    viewContextKey: item.viewContextKey,
    requestId: Date.now()
  })

  const htmlTab = usePreviewTabsStore
    .getState()
    .tabs.find(
      (tab) =>
        tab.kind === 'html' &&
        relativePagePathsEqual(tab.path, targetPath, projectRoot)
    )
  if (htmlTab) {
    usePreviewTabsStore.getState().setActiveTab(htmlTab.id)
  }
}

export function clearRequirementPreviewHighlight(): void {
  useRequirementsStore.getState().setHighlightTarget(null)
}
