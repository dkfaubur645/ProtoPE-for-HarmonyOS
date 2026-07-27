import type {
  CreateRequirementContextParams,
  RequirementItem,
  RequirementTargetScope
} from '@shared/types/requirements'

export function inferTargetScope(item: Partial<RequirementItem>): RequirementTargetScope {
  if (item.targetScope) return item.targetScope
  if (item.modalContainerSelector) return 'modal'
  if (item.viewContextKey) return 'view'
  if (item.targetType === 'element' && item.selector && item.selector !== 'body') return 'element'
  return 'page'
}

export function createRequirementFromContext(
  params: CreateRequirementContextParams
): RequirementItem {
  const now = Date.now()
  const scope = params.targetScope

  return {
    id: crypto.randomUUID(),
    pagePath: params.pagePath,
    targetType: 'page',
    targetScope: scope,
    selector: 'body',
    tagName: scope === 'modal' ? 'modal' : scope === 'view' ? 'view' : 'page',
    modalContainerSelector:
      scope === 'modal' ? params.modalContainerSelector : undefined,
    openTriggerSelector:
      scope === 'modal' ? params.openTriggerSelector : undefined,
    viewContextKey: scope === 'view' ? params.viewContextKey : undefined,
    name: '',
    description: '',
    descriptionFormat: 'markdown',
    attachments: [],
    createdAt: now,
    updatedAt: now
  }
}

export function resolveRequirementContextScope(
  modalContainerSelector: string | null | undefined,
  viewContextKey: string | null | undefined
): Exclude<RequirementTargetScope, 'element'> {
  const modal = modalContainerSelector?.trim()
  if (modal) return 'modal'
  const view = viewContextKey?.trim()
  if (view) return 'view'
  return 'page'
}

export function getRequirementScopeLabel(scope: RequirementTargetScope): string {
  switch (scope) {
    case 'modal':
      return '弹窗'
    case 'view':
      return '模块'
    case 'element':
      return '元素'
    default:
      return '页面'
  }
}

export interface PreviewContextSnapshot {
  pagePath: string
  modalContainerSelector?: string | null
  viewContextKey?: string | null
  openTriggerSelector?: string | null
}

/** Align a requirement draft with the live preview page/modal/module context. */
export function syncDraftToPreviewContext(
  draft: RequirementItem,
  preview: PreviewContextSnapshot
): RequirementItem {
  const scope = resolveRequirementContextScope(
    preview.modalContainerSelector,
    preview.viewContextKey
  )
  const modal = preview.modalContainerSelector?.trim()
  const viewKey = preview.viewContextKey?.trim()
  const openTrigger = preview.openTriggerSelector?.trim()

  return {
    ...draft,
    pagePath: preview.pagePath,
    targetType: 'page',
    targetScope: scope,
    selector: 'body',
    tagName: scope === 'modal' ? 'modal' : scope === 'view' ? 'view' : 'page',
    modalContainerSelector: scope === 'modal' ? modal : undefined,
    openTriggerSelector: scope === 'modal' ? openTrigger : undefined,
    viewContextKey: scope === 'view' ? viewKey : undefined
  }
}

export function isDraftSyncedToPreviewContext(
  draft: RequirementItem,
  preview: PreviewContextSnapshot
): boolean {
  const synced = syncDraftToPreviewContext(draft, preview)
  return (
    draft.pagePath === synced.pagePath &&
    draft.targetScope === synced.targetScope &&
    (draft.modalContainerSelector ?? undefined) === (synced.modalContainerSelector ?? undefined) &&
    (draft.openTriggerSelector ?? undefined) === (synced.openTriggerSelector ?? undefined) &&
    (draft.viewContextKey ?? undefined) === (synced.viewContextKey ?? undefined)
  )
}
