import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  ContentOverride,
  PreviewInteractionMode,
  PreviewMode,
  PreviewRuntimeConfig,
  PreviewUiState
} from '../model/PreviewTypes';
import { RequirementHighlightPayload, RequirementMarkerEntry, PreviewContextSnapshot, PreviewElementPayload } from '../model/RequirementTypes';
import {
  sanitizeElementPayload,
  sanitizePreviewContextSnapshot
} from '../common/shared/requirements/requirementContext';
import { FileService } from '../service/FileService';
import { PreviewService } from '../service/PreviewService';
import { ProjectService } from '../service/ProjectService';

const TAG: string = 'PreviewViewModel';
const DOMAIN: number = 0x0000;

export type PreviewElementHandler = (payload: PreviewElementPayload) => void;
export type PreviewContextHandler = (snapshot: PreviewContextSnapshot) => void;

/** JS 与 ArkTS 通信桥（注册到 Web.javaScriptProxy） */
export class PreviewBridge {
  private navigateHandler: (pagePath: string) => void;
  private elementSelectedHandler: PreviewElementHandler | null = null;
  private elementMenuHandler: PreviewElementHandler | null = null;
  private previewContextHandler: PreviewContextHandler | null = null;

  constructor(navigateHandler: (pagePath: string) => void) {
    this.navigateHandler = navigateHandler;
  }

  setElementSelectedHandler(handler: PreviewElementHandler | null): void {
    this.elementSelectedHandler = handler;
  }

  setElementMenuHandler(handler: PreviewElementHandler | null): void {
    this.elementMenuHandler = handler;
  }

  setPreviewContextHandler(handler: PreviewContextHandler | null): void {
    this.previewContextHandler = handler;
  }

  navigate(pagePath: string): void {
    if (typeof pagePath !== 'string' || pagePath.trim().length === 0) {
      hilog.warn(DOMAIN, TAG, 'runtime navigate ignored: empty path');
      return;
    }
    const normalized = PreviewService.normalizePagePath(pagePath.trim());
    if (!PreviewService.isPreviewableHtml(normalized)) {
      hilog.warn(DOMAIN, TAG, 'runtime navigate ignored: %{public}s', pagePath);
      return;
    }
    hilog.info(DOMAIN, TAG, 'runtime navigate: %{public}s', normalized);
    this.navigateHandler(pagePath.trim());
  }

  onPageReady(pagePath: string): void {
    hilog.info(DOMAIN, TAG, 'page ready: %{public}s', pagePath);
  }

  onElementSelected(payloadJson: string): void {
    const payload = PreviewBridge.parseElementPayload(payloadJson);
    if (payload !== null && this.elementSelectedHandler !== null) {
      this.elementSelectedHandler(payload);
    }
  }

  onElementMenu(payloadJson: string): void {
    const payload = PreviewBridge.parseElementPayload(payloadJson);
    if (payload !== null && this.elementMenuHandler !== null) {
      this.elementMenuHandler(payload);
    }
  }

  onPreviewContext(payloadJson: string): void {
    const snapshot = PreviewBridge.parsePreviewContext(payloadJson);
    if (snapshot !== null && this.previewContextHandler !== null) {
      this.previewContextHandler(snapshot);
    }
  }

  private static parseElementPayload(raw: string): PreviewElementPayload | null {
    try {
      const parsed = JSON.parse(raw) as PreviewElementPayload;
      return sanitizeElementPayload(parsed);
    } catch (error) {
      return null;
    }
  }

  private static parsePreviewContext(raw: string): PreviewContextSnapshot | null {
    try {
      const parsed = JSON.parse(raw) as PreviewContextSnapshot;
      return sanitizePreviewContextSnapshot(parsed);
    } catch (error) {
      return null;
    }
  }
}

/** 预览子系统 ViewModel，对齐 spec §12.4 */
export class PreviewViewModel {
  private static instance: PreviewViewModel | null = null;

  readonly uiState: PreviewUiState = new PreviewUiState();
  readonly bridge: PreviewBridge;
  private overrides: ContentOverride[] = [];
  private onDiskChangeListener: (() => void) | null = null;
  private highlightPayload: RequirementHighlightPayload | null = null;
  private markerProvider: (() => RequirementMarkerEntry[]) | null = null;
  private lastNavigatePath: string = '';
  private lastNavigateAt: number = 0;
  private pendingNavigatePath: string = '';
  private navigateTimer: number = -1;
  private uiListeners: Array<() => void> = [];
  private constructor() {
    this.bridge = new PreviewBridge((pagePath: string) => {
      this.navigateTo(pagePath);
    });
  }

  static getInstance(): PreviewViewModel {
    if (PreviewViewModel.instance === null) {
      PreviewViewModel.instance = new PreviewViewModel();
    }
    return PreviewViewModel.instance;
  }

  onUiChanged(listener: () => void): void {
    this.uiListeners.push(listener);
  }

  clearUiListeners(): void {
    this.uiListeners = [];
  }

  offUiChanged(listener: () => void): void {
    const next: Array<() => void> = [];
    for (let i = 0; i < this.uiListeners.length; i++) {
      if (this.uiListeners[i] !== listener) {
        next.push(this.uiListeners[i]);
      }
    }
    this.uiListeners = next;
  }

  private notifyUiListeners(): void {
    for (let i = 0; i < this.uiListeners.length; i++) {
      this.uiListeners[i]();
    }
  }

  start(projectRoot: string): void {
    this.uiState.projectRoot = projectRoot;
    this.uiState.pagePath = '';
    this.uiState.previewMode = 'page';
    this.uiState.interactionMode = 'create';
    this.uiState.selectElementMode = false;
    this.uiState.requirementMarkersVisible = false;
    this.overrides = [];
    this.uiState.hasOverride = false;
    this.highlightPayload = null;
    this.bumpRevision();
  }

  stop(): void {
    this.uiState.projectRoot = '';
    this.uiState.pagePath = '';
    this.overrides = [];
    this.uiState.hasOverride = false;
    this.uiState.selectElementMode = false;
    this.uiState.requirementMarkersVisible = false;
    this.onDiskChangeListener = null;
    this.highlightPayload = null;
    this.markerProvider = null;
    this.bumpRevision();
  }

  setMarkerProvider(provider: (() => RequirementMarkerEntry[]) | null): void {
    this.markerProvider = provider;
    this.bumpPreviewConfig();
  }

  setOnDiskChangeListener(listener: (() => void) | null): void {
    this.onDiskChangeListener = listener;
  }

  notifyDiskChanged(): void {
    if (this.onDiskChangeListener !== null) {
      this.onDiskChangeListener();
    }
  }

  onProjectFilesChanged(autoReload: boolean = false): void {
    const currentOverride = PreviewService.findOverride(this.overrides, this.uiState.pagePath);
    if (currentOverride === null) {
      if (autoReload) {
        this.requestPreviewLoad();
      } else {
        this.bumpContentRevisionOnly();
      }
    }
  }

  hasPreviewPage(): boolean {
    return PreviewService.hasPreviewPageTarget(this.uiState.projectRoot, this.uiState.pagePath);
  }

  async canLoadCurrentPage(): Promise<boolean> {
    return await PreviewService.previewPageExists(
      this.uiState.projectRoot,
      this.uiState.pagePath,
      this.overrides
    );
  }

  async openInitialPageIfExists(): Promise<void> {
    if (this.uiState.projectRoot.length === 0) {
      return;
    }
    const indexPath = 'index.html';
    const indexExists = await PreviewService.previewPageExists(
      this.uiState.projectRoot,
      indexPath,
      this.overrides
    );
    if (indexExists) {
      this.navigateTo(indexPath);
    }
  }

  clearPreviewPage(): void {
    if (this.uiState.pagePath.length === 0) {
      return;
    }
    this.uiState.pagePath = '';
    this.lastNavigatePath = '';
    this.lastNavigateAt = 0;
    this.bumpRevision();
  }

  async syncPreviewPageWithDisk(): Promise<void> {
    if (!this.hasPreviewPage()) {
      return;
    }
    const exists = await this.canLoadCurrentPage();
    if (!exists) {
      this.clearPreviewPage();
    }
  }

  navigateTo(pagePath: string): void {
    let pathPart = pagePath.split('#')[0];
    const hashPart = pagePath.indexOf('#') >= 0 ? pagePath.substring(pagePath.indexOf('#')) : '';
    const queryIdx = pathPart.indexOf('?');
    let queryPart = '';
    if (queryIdx >= 0) {
      queryPart = pathPart.substring(queryIdx);
      pathPart = pathPart.substring(0, queryIdx);
    }
    const normalized = PreviewService.normalizePagePath(pathPart);
    if (!PreviewService.isPreviewableHtml(normalized)) {
      return;
    }
    const fullPath = `${normalized}${queryPart}${hashPart}`;
    const now = Date.now();
    if (this.lastNavigatePath === fullPath && now - this.lastNavigateAt < 300) {
      return;
    }
    this.pendingNavigatePath = fullPath;
    if (this.navigateTimer >= 0) {
      clearTimeout(this.navigateTimer);
    }
    this.navigateTimer = setTimeout(() => {
      this.navigateTimer = -1;
      this.commitNavigate(this.pendingNavigatePath);
    }, 120);
  }

  private commitNavigate(fullPath: string): void {
    if (fullPath.length === 0) {
      return;
    }
    this.lastNavigatePath = fullPath;
    this.lastNavigateAt = Date.now();
    this.uiState.pagePath = fullPath;
    if (this.uiState.previewMode === 'canvas') {
      this.uiState.previewMode = 'page';
    }
    this.requestPreviewLoad();
  }

  openFromFileTree(relativePath: string): void {
    if (PreviewService.isPreviewableHtml(relativePath)) {
      this.navigateTo(relativePath);
    }
  }

  openGeneratedPage(relativePath: string): void {
    const normalized = PreviewService.normalizePagePath(PreviewService.getPageFilePath(relativePath));
    if (!PreviewService.isPreviewableHtml(normalized)) {
      this.refreshPreview();
      return;
    }
    this.lastNavigatePath = '';
    this.lastNavigateAt = 0;
    this.overrides = [];
    this.uiState.hasOverride = false;
    this.uiState.pagePath = normalized;
    if (this.uiState.previewMode === 'canvas') {
      this.uiState.previewMode = 'page';
    }
    this.requestPreviewLoad();
  }

  setPreviewMode(mode: PreviewMode): void {
    if (this.uiState.previewMode === mode) {
      return;
    }
    this.uiState.previewMode = mode;
    if (mode === 'canvas') {
      this.refreshCanvasPages().catch(() => {
        hilog.warn(DOMAIN, TAG, 'refreshCanvasPages failed');
      });
    } else {
      this.bumpRevision();
    }
  }

  togglePreviewMode(): void {
    if (this.uiState.previewMode === 'page') {
      this.setPreviewMode('canvas');
    } else {
      this.setPreviewMode('page');
    }
  }

  async refreshCanvasPages(): Promise<void> {
    if (this.uiState.projectRoot.length === 0) {
      if (this.uiState.canvasPages.length > 0) {
        this.uiState.canvasPages = [];
        this.bumpRevision();
      }
      return;
    }
    const pages = await ProjectService.listHtmlPages(this.uiState.projectRoot);
    if (PreviewViewModel.samePageList(this.uiState.canvasPages, pages)) {
      return;
    }
    this.uiState.canvasPages = pages;
    this.bumpRevision();
  }

  private static samePageList(left: string[], right: string[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i++) {
      if (left[i] !== right[i]) {
        return false;
      }
    }
    return true;
  }

  setLoading(loading: boolean): void {
    if (this.uiState.isLoading === loading) {
      return;
    }
    this.uiState.isLoading = loading;
  }

  setInteractionMode(mode: PreviewInteractionMode): void {
    this.uiState.interactionMode = mode;
    if (mode === 'preview') {
      this.uiState.selectElementMode = false;
    }
    this.bumpPreviewConfig();
  }

  toggleSelectElementMode(): void {
    this.uiState.selectElementMode = !this.uiState.selectElementMode;
    this.bumpPreviewConfig();
  }

  setSelectElementMode(enabled: boolean): void {
    this.uiState.selectElementMode = enabled;
    this.bumpPreviewConfig();
  }

  toggleRequirementMarkers(): void {
    this.uiState.requirementMarkersVisible = !this.uiState.requirementMarkersVisible;
    this.bumpPreviewConfig();
  }

  setHighlightPayload(payload: RequirementHighlightPayload | null): void {
    if (payload === null && this.highlightPayload === null) {
      return;
    }
    if (payload !== null && this.highlightPayload !== null &&
      payload.selector === this.highlightPayload.selector &&
      payload.name === this.highlightPayload.name &&
      payload.requestId === this.highlightPayload.requestId) {
      return;
    }
    this.highlightPayload = payload;
    this.bumpPreviewConfig();
  }

  setOverride(relativePath: string, content: string): void {
    const normalized = PreviewService.normalizePagePath(relativePath);
    let replaced = false;
    for (let i = 0; i < this.overrides.length; i++) {
      if (this.overrides[i].relativePath === normalized) {
        this.overrides[i].content = content;
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      this.overrides.push(new ContentOverride(normalized, content));
    }
    this.uiState.hasOverride = this.overrides.length > 0;
    this.bumpRevision();
  }

  clearOverride(relativePath: string): void {
    const normalized = PreviewService.normalizePagePath(relativePath);
    const next: ContentOverride[] = [];
    for (let i = 0; i < this.overrides.length; i++) {
      if (this.overrides[i].relativePath !== normalized) {
        next.push(this.overrides[i]);
      }
    }
    this.overrides = next;
    this.uiState.hasOverride = this.overrides.length > 0;
    this.bumpRevision();
  }

  clearAllOverrides(): void {
    this.overrides = [];
    this.uiState.hasOverride = false;
    this.bumpRevision();
  }

  getOverrides(): ContentOverride[] {
    return this.overrides;
  }

  hasOverrideFor(path: string): boolean {
    return PreviewService.findOverride(this.overrides, path) !== null;
  }

  refreshPreview(): void {
    this.requestPreviewLoad();
  }

  private requestPreviewLoad(): void {
    this.uiState.contentRevision++;
    this.uiState.loadRequestRevision++;
    this.uiState.previewConfigRevision++;
    this.notifyUiListeners();
  }

  bumpRevision(): void {
    this.requestPreviewLoad();
  }

  bumpContentRevision(): void {
    this.requestPreviewLoad();
  }

  private bumpContentRevisionOnly(): void {
    this.uiState.contentRevision++;
    this.notifyUiListeners();
  }

  bumpPreviewConfig(): void {
    this.uiState.previewConfigRevision++;
    this.notifyUiListeners();
  }

  buildPreviewConfigJson(): string {
    const config = new PreviewRuntimeConfig();
    config.mode = this.uiState.interactionMode;
    config.selectElement = this.uiState.selectElementMode;
    config.markersVisible = this.uiState.requirementMarkersVisible;
    if (this.markerProvider !== null) {
      const markers = this.markerProvider();
      const markerObjects: Object[] = [];
      for (let i = 0; i < markers.length; i++) {
        markerObjects.push(markers[i]);
      }
      config.markers = markerObjects;
    }
    config.highlight = this.highlightPayload;
    return JSON.stringify(config);
  }

  async buildPreviewHtml(): Promise<string> {
    if (this.uiState.projectRoot.length === 0) {
      throw new Error('未打开项目');
    }
    if (!this.hasPreviewPage()) {
      throw new Error('当前没有可预览的 HTML 页面');
    }
    const filePath = PreviewService.getPageFilePath(this.uiState.pagePath);
    return await PreviewService.buildPreviewHtml(
      filePath,
      this.uiState.pagePath,
      this.uiState.projectRoot,
      this.overrides
    );
  }

  getBaseUrl(): string {
    return PreviewService.getBaseUrl(this.uiState.projectRoot);
  }

  async flushOverridesToDisk(): Promise<void> {
    if (this.uiState.projectRoot.length === 0) {
      return;
    }
    for (let i = 0; i < this.overrides.length; i++) {
      const item = this.overrides[i];
      const absPath = FileService.joinPath(this.uiState.projectRoot, item.relativePath);
      await FileService.writeText(absPath, item.content);
    }
    this.clearAllOverrides();
  }
}
