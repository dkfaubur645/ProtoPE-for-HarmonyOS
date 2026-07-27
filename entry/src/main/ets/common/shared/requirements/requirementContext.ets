import { util } from '@kit.ArkTS';
import {
  CreateRequirementContextParams,
  CreateRequirementFromElementParams,
  PreviewContextSnapshot,
  PreviewElementPayload,
  RequirementItem,
  RequirementTargetScope
} from '../../../model/RequirementTypes';

/** Web/JSON 可选字符串归一化（null/undefined → 空串） */
export function normalizeOptionalText(value: string | null | undefined): string {
  if (value === undefined || value === null) {
    return '';
  }
  return value.trim();
}

export function sanitizePreviewContextSnapshot(source: PreviewContextSnapshot): PreviewContextSnapshot {
  const snapshot = new PreviewContextSnapshot();
  snapshot.pagePath = normalizeOptionalText(source.pagePath);
  if (snapshot.pagePath.length === 0) {
    snapshot.pagePath = 'index.html';
  }
  const modal = normalizeOptionalText(source.modalContainerSelector);
  if (modal.length > 0) {
    snapshot.modalContainerSelector = modal;
  }
  const viewKey = normalizeOptionalText(source.viewContextKey);
  if (viewKey.length > 0) {
    snapshot.viewContextKey = viewKey;
  }
  const openTrigger = normalizeOptionalText(source.openTriggerSelector);
  if (openTrigger.length > 0) {
    snapshot.openTriggerSelector = openTrigger;
  }
  return snapshot;
}

export function sanitizeElementPayload(source: PreviewElementPayload): PreviewElementPayload | null {
  const payload = new PreviewElementPayload();
  payload.selector = normalizeOptionalText(source.selector);
  if (payload.selector.length === 0) {
    return null;
  }
  payload.tagName = normalizeOptionalText(source.tagName);
  if (payload.tagName.length === 0) {
    payload.tagName = 'element';
  }
  payload.label = normalizeOptionalText(source.label);
  if (payload.label.length === 0) {
    payload.label = payload.tagName;
  }
  const modal = normalizeOptionalText(source.modalContainerSelector);
  if (modal.length > 0) {
    payload.modalContainerSelector = modal;
  }
  const openTrigger = normalizeOptionalText(source.openTriggerSelector);
  if (openTrigger.length > 0) {
    payload.openTriggerSelector = openTrigger;
  }
  const viewKey = normalizeOptionalText(source.viewContextKey);
  if (viewKey.length > 0) {
    payload.viewContextKey = viewKey;
  }
  return payload;
}

export function inferTargetScope(item: RequirementItem): RequirementTargetScope {
  if (item.targetScope.length > 0) {
    return item.targetScope;
  }
  if (item.modalContainerSelector !== undefined && item.modalContainerSelector.length > 0) {
    return 'modal';
  }
  if (item.viewContextKey !== undefined && item.viewContextKey.length > 0) {
    return 'view';
  }
  if (item.targetType === 'element' && item.selector !== 'body') {
    return 'element';
  }
  return 'page';
}

export function createRequirementFromContext(params: CreateRequirementContextParams): RequirementItem {
  const now = Date.now();
  const scope = params.targetScope;
  const item = new RequirementItem();
  item.id = util.generateRandomUUID(true);
  item.pagePath = params.pagePath;
  item.targetType = 'page';
  item.targetScope = scope;
  item.selector = 'body';
  if (scope === 'modal') {
    item.tagName = 'modal';
    item.modalContainerSelector = params.modalContainerSelector;
    item.openTriggerSelector = params.openTriggerSelector;
  } else if (scope === 'view') {
    item.tagName = 'view';
    item.viewContextKey = params.viewContextKey;
  } else {
    item.tagName = 'page';
  }
  item.name = '';
  item.description = '';
  item.descriptionFormat = 'markdown';
  item.createdAt = now;
  item.updatedAt = now;
  return item;
}

export function createRequirementFromElement(params: CreateRequirementFromElementParams): RequirementItem {
  const now = Date.now();
  const item = new RequirementItem();
  item.id = util.generateRandomUUID(true);
  item.pagePath = params.pagePath;
  item.selector = params.selector;
  item.tagName = params.tagName;
  item.modalContainerSelector = normalizeOptionalText(params.modalContainerSelector);
  item.openTriggerSelector = normalizeOptionalText(params.openTriggerSelector);
  item.viewContextKey = normalizeOptionalText(params.viewContextKey);
  item.name = params.label;
  item.description = '';
  item.descriptionFormat = 'markdown';
  item.createdAt = now;
  item.updatedAt = now;

  if (params.selector === 'body') {
    item.targetType = 'page';
    item.targetScope = resolveRequirementContextScope(
      params.modalContainerSelector,
      params.viewContextKey
    );
    item.selector = 'body';
  } else {
    item.targetType = 'element';
    item.targetScope = 'element';
  }
  if (item.targetScope === 'modal') {
    item.tagName = 'modal';
  } else if (item.targetScope === 'view') {
    item.tagName = 'view';
  }
  return item;
}

export function resolveRequirementContextScope(
  modalContainerSelector: string | null | undefined,
  viewContextKey: string | null | undefined
): RequirementTargetScope {
  const modal = normalizeOptionalText(modalContainerSelector);
  if (modal.length > 0) {
    return 'modal';
  }
  const view = normalizeOptionalText(viewContextKey);
  if (view.length > 0) {
    return 'view';
  }
  return 'page';
}

export function getRequirementScopeLabel(scope: RequirementTargetScope): string {
  switch (scope) {
    case 'modal':
      return '弹窗';
    case 'view':
      return '模块';
    case 'element':
      return '元素';
    default:
      return '页面';
  }
}

export function syncDraftToPreviewContext(
  draft: RequirementItem,
  preview: PreviewContextSnapshot
): RequirementItem {
  const scope = resolveRequirementContextScope(
    preview.modalContainerSelector,
    preview.viewContextKey
  );
  const synced = new RequirementItem();
  synced.id = draft.id;
  synced.pagePath = preview.pagePath;
  synced.targetType = 'page';
  synced.targetScope = scope;
  synced.selector = 'body';
  synced.tagName = scope === 'modal' ? 'modal' : scope === 'view' ? 'view' : 'page';
  synced.modalContainerSelector = scope === 'modal'
    ? normalizeOptionalText(preview.modalContainerSelector)
    : undefined;
  synced.openTriggerSelector = scope === 'modal'
    ? normalizeOptionalText(preview.openTriggerSelector)
    : undefined;
  synced.viewContextKey = scope === 'view'
    ? normalizeOptionalText(preview.viewContextKey)
    : undefined;
  synced.name = draft.name;
  synced.description = draft.description;
  synced.descriptionFormat = draft.descriptionFormat;
  synced.attachments = draft.attachments.slice();
  synced.createdAt = draft.createdAt;
  synced.updatedAt = draft.updatedAt;
  return synced;
}

export function buildPreviewContextFromSnapshot(
  pagePath: string,
  modalContainerSelector?: string | null,
  viewContextKey?: string | null,
  openTriggerSelector?: string | null
): PreviewContextSnapshot {
  const snapshot = new PreviewContextSnapshot();
  snapshot.pagePath = normalizeOptionalText(pagePath);
  if (snapshot.pagePath.length === 0) {
    snapshot.pagePath = 'index.html';
  }
  const modal = normalizeOptionalText(modalContainerSelector);
  if (modal.length > 0) {
    snapshot.modalContainerSelector = modal;
  }
  const view = normalizeOptionalText(viewContextKey);
  if (view.length > 0) {
    snapshot.viewContextKey = view;
  }
  const trigger = normalizeOptionalText(openTriggerSelector);
  if (trigger.length > 0) {
    snapshot.openTriggerSelector = trigger;
  }
  return snapshot;
}

export function cloneRequirementItem(source: RequirementItem): RequirementItem {
  const copy = new RequirementItem();
  copy.id = source.id;
  copy.pagePath = source.pagePath;
  copy.targetType = source.targetType;
  copy.targetScope = source.targetScope;
  copy.selector = source.selector;
  copy.tagName = source.tagName;
  copy.modalContainerSelector = source.modalContainerSelector;
  copy.openTriggerSelector = source.openTriggerSelector;
  copy.viewContextKey = source.viewContextKey;
  copy.name = source.name;
  copy.description = source.description;
  copy.descriptionFormat = source.descriptionFormat;
  copy.attachments = source.attachments.slice();
  copy.createdAt = source.createdAt;
  copy.updatedAt = source.updatedAt;
  return copy;
}
