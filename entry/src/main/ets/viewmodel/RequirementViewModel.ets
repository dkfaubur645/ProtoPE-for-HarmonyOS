import {
  CreateRequirementContextParams,
  CreateRequirementFromElementParams,
  PreviewContextSnapshot,
  PreviewElementPayload,
  RequirementHighlightPayload,
  RequirementItem,
  RequirementMarkerEntry,
  RequirementAttachment,
  RequirementTargetScope
} from '../model/RequirementTypes';
import {
  buildPreviewContextFromSnapshot,
  cloneRequirementItem,
  createRequirementFromContext,
  createRequirementFromElement,
  getRequirementScopeLabel,
  normalizeOptionalText,
  resolveRequirementContextScope,
  sanitizePreviewContextSnapshot,
  syncDraftToPreviewContext
} from '../common/shared/requirements/requirementContext';
import { RequirementService } from '../service/RequirementService';
import { PreviewViewModel } from './PreviewViewModel';

/** 需求 UI 状态 */
@Observed
export class RequirementUiState {
  items: RequirementItem[] = [];
  selectedId: string = '';
  draftName: string = '';
  draftDescription: string = '';
  draftScopeLabel: string = '页面';
  draftPagePath: string = 'index.html';
  draftSelector: string = 'body';
  draftAttachments: RequirementAttachment[] = [];
  isDirty: boolean = false;
  isReadOnly: boolean = false;
  isNewDraft: boolean = false;
  revision: number = 0;
}

/** 需求管理 ViewModel，对齐 spec §8.5 / §13 */
export class RequirementViewModel {
  private static instance: RequirementViewModel | null = null;

  readonly uiState: RequirementUiState = new RequirementUiState();
  private projectRoot: string = '';
  private previewContext: PreviewContextSnapshot = new PreviewContextSnapshot();
  private draftItem: RequirementItem | null = null;
  private highlightPayload: RequirementHighlightPayload | null = null;
  private listeners: Array<() => void> = [];

  static getInstance(): RequirementViewModel {
    if (RequirementViewModel.instance === null) {
      RequirementViewModel.instance = new RequirementViewModel();
    }
    return RequirementViewModel.instance;
  }

  onUiChanged(listener: () => void): void {
    this.listeners.push(listener);
  }

  clearUiListeners(): void {
    this.listeners = [];
  }

  private notifyUi(refreshPreviewMarkers: boolean = false): void {
    this.uiState.revision++;
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i]();
    }
    if (refreshPreviewMarkers) {
      PreviewViewModel.getInstance().bumpPreviewConfig();
    }
  }

  async start(projectRoot: string, readOnly: boolean): Promise<void> {
    this.projectRoot = projectRoot;
    this.uiState.isReadOnly = readOnly;
    this.previewContext.pagePath = PreviewViewModel.getInstance().uiState.pagePath;
    const items = await RequirementService.loadRequirements(projectRoot);
    this.uiState.items = items;
    this.uiState.selectedId = '';
    this.uiState.isNewDraft = false;
    this.draftItem = null;
    this.resetDraftFields();
    this.uiState.isDirty = false;
    this.notifyUi(true);
  }

  stop(): void {
    this.projectRoot = '';
    this.uiState.items = [];
    this.uiState.selectedId = '';
    this.uiState.isNewDraft = false;
    this.draftItem = null;
    this.highlightPayload = null;
    this.resetDraftFields();
    this.uiState.isDirty = false;
    this.notifyUi();
  }

  updatePreviewContext(snapshot: PreviewContextSnapshot): void {
    const sanitized = sanitizePreviewContextSnapshot(snapshot);
    this.previewContext.pagePath = sanitized.pagePath;
    this.previewContext.modalContainerSelector = sanitized.modalContainerSelector;
    this.previewContext.viewContextKey = sanitized.viewContextKey;
    this.previewContext.openTriggerSelector = sanitized.openTriggerSelector;
  }

  getPreviewContext(): PreviewContextSnapshot {
    return buildPreviewContextFromSnapshot(
      PreviewViewModel.getInstance().uiState.pagePath,
      this.previewContext.modalContainerSelector,
      this.previewContext.viewContextKey,
      this.previewContext.openTriggerSelector
    );
  }

  getSelectedItem(): RequirementItem | null {
    if (this.uiState.selectedId.length === 0) {
      return null;
    }
    for (let i = 0; i < this.uiState.items.length; i++) {
      if (this.uiState.items[i].id === this.uiState.selectedId) {
        return this.uiState.items[i];
      }
    }
    return null;
  }

  selectItem(id: string): void {
    if (this.uiState.isDirty) {
      this.applyDraftToItem(false);
    }
    this.uiState.selectedId = id;
    this.uiState.isNewDraft = false;
    const item = this.getSelectedItem();
    if (item === null) {
      this.draftItem = null;
      this.resetDraftFields();
      this.highlightPayload = null;
      this.notifyUi();
      return;
    }
    this.draftItem = cloneRequirementItem(item);
    this.syncDraftFieldsFromItem(item);
    this.focusRequirementInPreview(item);
    this.notifyUi(false);
  }

  createFromCurrentPreviewContext(): RequirementItem {
    const preview = this.getPreviewContext();
    const scope = resolveRequirementContextScope(
      preview.modalContainerSelector,
      preview.viewContextKey
    ) as RequirementTargetScope;
    const params = new CreateRequirementContextParams();
    params.pagePath = preview.pagePath;
    params.targetScope = scope;
    params.modalContainerSelector = preview.modalContainerSelector;
    params.openTriggerSelector = preview.openTriggerSelector;
    params.viewContextKey = preview.viewContextKey;
    return createRequirementFromContext(params);
  }

  createFromElementPayload(payload: PreviewElementPayload): RequirementItem {
    const preview = this.getPreviewContext();
    const params = new CreateRequirementFromElementParams();
    params.pagePath = preview.pagePath;
    params.selector = payload.selector;
    params.tagName = payload.tagName;
    params.label = payload.label;
    params.modalContainerSelector = normalizeOptionalText(payload.modalContainerSelector);
    params.openTriggerSelector = normalizeOptionalText(payload.openTriggerSelector);
    params.viewContextKey = normalizeOptionalText(payload.viewContextKey);
    if (params.modalContainerSelector.length === 0) {
      params.modalContainerSelector = undefined;
    }
    if (params.openTriggerSelector.length === 0) {
      params.openTriggerSelector = undefined;
    }
    if (params.viewContextKey.length === 0) {
      params.viewContextKey = undefined;
    }
    return createRequirementFromElement(params);
  }

  beginNewRequirement(item: RequirementItem): void {
    if (this.uiState.isDirty) {
      this.applyDraftToItem(false);
    }
    this.draftItem = item;
    this.uiState.selectedId = item.id;
    this.uiState.isNewDraft = true;
    this.uiState.items = [item].concat(this.uiState.items);
    this.syncDraftFieldsFromItem(item);
    this.uiState.isDirty = true;
    this.notifyUi(true);
  }

  setDraftName(name: string): void {
    this.uiState.draftName = name;
    this.uiState.isDirty = true;
    this.notifyUi();
  }

  setDraftDescription(description: string): void {
    this.uiState.draftDescription = description;
    this.uiState.isDirty = true;
    this.notifyUi();
  }

  async saveDraft(): Promise<void> {
    if (this.projectRoot.length === 0 || this.uiState.isReadOnly) {
      return;
    }
    this.applyDraftToItem(true);
    await RequirementService.saveRequirements(this.projectRoot, this.uiState.items);
    this.uiState.isDirty = false;
    this.uiState.isNewDraft = false;
    this.notifyUi(true);
  }

  backToList(): void {
    if (this.uiState.isNewDraft) {
      const draftId = this.uiState.selectedId;
      if (draftId.length > 0) {
        const nextItems: RequirementItem[] = [];
        for (let i = 0; i < this.uiState.items.length; i++) {
          if (this.uiState.items[i].id !== draftId) {
            nextItems.push(this.uiState.items[i]);
          }
        }
        this.uiState.items = nextItems;
      }
    } else if (this.uiState.isDirty) {
      this.applyDraftToItem(false);
    }
    this.uiState.selectedId = '';
    this.uiState.isNewDraft = false;
    this.draftItem = null;
    this.highlightPayload = null;
    this.clearPreviewHighlight();
    this.resetDraftFields();
    this.uiState.isDirty = false;
    this.notifyUi();
  }

  async persistAll(): Promise<void> {
    if (this.projectRoot.length === 0) {
      return;
    }
    if (this.uiState.isDirty) {
      this.applyDraftToItem(true);
    }
    await RequirementService.saveRequirements(this.projectRoot, this.uiState.items);
    this.uiState.isDirty = false;
    this.notifyUi();
  }

  async deleteSelected(): Promise<void> {
    if (this.uiState.isReadOnly || this.uiState.selectedId.length === 0) {
      return;
    }
    await this.deleteItem(this.uiState.selectedId);
  }

  async deleteItem(itemId: string): Promise<void> {
    if (this.uiState.isReadOnly || itemId.length === 0) {
      return;
    }
    const nextItems: RequirementItem[] = [];
    for (let i = 0; i < this.uiState.items.length; i++) {
      if (this.uiState.items[i].id !== itemId) {
        nextItems.push(this.uiState.items[i]);
      }
    }
    this.uiState.items = nextItems;
    if (this.uiState.selectedId === itemId) {
      this.uiState.selectedId = '';
      this.uiState.isNewDraft = false;
      this.draftItem = null;
      this.highlightPayload = null;
      this.clearPreviewHighlight();
      this.resetDraftFields();
    }
    await RequirementService.saveRequirements(this.projectRoot, this.uiState.items);
    this.uiState.isDirty = false;
    this.notifyUi(true);
  }

  async addAttachment(): Promise<void> {
    if (this.uiState.isReadOnly || this.draftItem === null) {
      return;
    }
    const existingNames: string[] = [];
    for (let i = 0; i < this.draftItem.attachments.length; i++) {
      existingNames.push(this.draftItem.attachments[i].name);
    }
    const attachment = await RequirementService.addAttachmentFromPicker(
      this.projectRoot,
      this.draftItem.id,
      existingNames
    );
    if (attachment === null) {
      return;
    }
    this.draftItem.attachments.push(attachment);
    this.applyDraftToItem(false);
    this.uiState.isDirty = true;
    await this.saveDraft();
  }

  async removeAttachment(attachmentId: string): Promise<void> {
    if (this.uiState.isReadOnly || this.draftItem === null) {
      return;
    }
    const nextAttachments: RequirementAttachment[] = [];
    for (let i = 0; i < this.draftItem.attachments.length; i++) {
      const entry = this.draftItem.attachments[i];
      if (entry.id !== attachmentId) {
        nextAttachments.push(entry);
      } else {
        await RequirementService.removeAttachment(this.projectRoot, entry.path);
      }
    }
    this.draftItem.attachments = nextAttachments;
    this.applyDraftToItem(false);
    this.uiState.isDirty = true;
    await this.saveDraft();
  }

  focusRequirementInPreview(item: RequirementItem): void {
    const previewVm = PreviewViewModel.getInstance();
    if (item.pagePath.length > 0 && item.pagePath !== previewVm.uiState.pagePath) {
      previewVm.navigateTo(item.pagePath);
    }
    const payload = new RequirementHighlightPayload();
    payload.selector = item.selector;
    payload.name = item.name.length > 0 ? item.name : '未命名需求';
    payload.targetType = item.targetType;
    payload.modalContainerSelector = item.modalContainerSelector;
    payload.openTriggerSelector = item.openTriggerSelector;
    payload.viewContextKey = item.viewContextKey;
    payload.requestId = item.id.length;
    for (let i = 0; i < item.id.length; i++) {
      payload.requestId = payload.requestId * 31 + item.id.charCodeAt(i);
    }
    this.highlightPayload = payload;
    previewVm.setHighlightPayload(payload);
  }

  clearPreviewHighlight(): void {
    this.highlightPayload = null;
    PreviewViewModel.getInstance().setHighlightPayload(null);
  }

  getMarkersForCurrentPage(): RequirementMarkerEntry[] {
    const pagePath = PreviewViewModel.getInstance().uiState.pagePath;
    const markers: RequirementMarkerEntry[] = [];
    for (let i = 0; i < this.uiState.items.length; i++) {
      const item = this.uiState.items[i];
      if (item.pagePath !== pagePath) {
        continue;
      }
      const marker = new RequirementMarkerEntry();
      marker.id = item.id;
      marker.selector = item.selector;
      marker.name = item.name.length > 0 ? item.name : '未命名需求';
      marker.targetType = item.targetType;
      markers.push(marker);
    }
    return markers;
  }

  getHighlightPayload(): RequirementHighlightPayload | null {
    return this.highlightPayload;
  }

  private applyDraftToItem(persistScopeSync: boolean): void {
    if (this.draftItem === null) {
      return;
    }
    let nextItem = cloneRequirementItem(this.draftItem);
    nextItem.name = this.uiState.draftName;
    nextItem.description = this.uiState.draftDescription;
    nextItem.updatedAt = Date.now();
    if (persistScopeSync) {
      nextItem = syncDraftToPreviewContext(nextItem, this.getPreviewContext());
    }
    const nextItems: RequirementItem[] = [];
    let found = false;
    for (let i = 0; i < this.uiState.items.length; i++) {
      if (this.uiState.items[i].id === nextItem.id) {
        nextItems.push(nextItem);
        found = true;
      } else {
        nextItems.push(this.uiState.items[i]);
      }
    }
    if (!found) {
      nextItems.unshift(nextItem);
    }
    this.uiState.items = nextItems;
    this.draftItem = cloneRequirementItem(nextItem);
    this.syncDraftFieldsFromItem(nextItem);
  }

  private syncDraftFieldsFromItem(item: RequirementItem): void {
    this.uiState.draftName = item.name;
    this.uiState.draftDescription = item.description;
    this.uiState.draftScopeLabel = getRequirementScopeLabel(item.targetScope);
    this.uiState.draftPagePath = item.pagePath;
    this.uiState.draftSelector = item.selector;
    this.uiState.draftAttachments = item.attachments.slice();
  }

  private resetDraftFields(): void {
    this.uiState.draftName = '';
    this.uiState.draftDescription = '';
    this.uiState.draftScopeLabel = '页面';
    this.uiState.draftPagePath = PreviewViewModel.getInstance().uiState.pagePath;
    this.uiState.draftSelector = 'body';
    this.uiState.draftAttachments = [];
  }
}
