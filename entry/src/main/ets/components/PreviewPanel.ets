import { webview } from '@kit.ArkWeb';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { PreviewUiState } from '../model/PreviewTypes';
import { PreviewService } from '../service/PreviewService';
import { PreviewBridge, PreviewViewModel } from '../viewmodel/PreviewViewModel';
import { PreviewWelcomeLottie } from './PreviewWelcomeLottie';
import { WORKSPACE_PANEL_RADIUS, WORKSPACE_PREVIEW_INSET } from '../common/shared/constants';

const TAG: string = 'PreviewPanel';
const DOMAIN: number = 0x0000;

/** Web 预览面板：有真实 HTML 时挂载 WebView；否则显示 ArkUI 原生欢迎态 */
@Component
export struct PreviewPanel {
  @ObjectLink @Watch('onPreviewStateChanged') previewState: PreviewUiState;
  @Prop @Watch('onPreviewRefreshKeyChanged') previewRefreshKey: number = 0;
  @Prop showRequirementToolbar: boolean = false;
  @Prop showToolbar: boolean = true;
  @Prop fusedLayout: boolean = false;
  onAddRequirementFromContext: () => void = () => {
  };

  private controller: webview.WebviewController = new webview.WebviewController();
  private previewVm: PreviewViewModel = PreviewViewModel.getInstance();
  private bridge: PreviewBridge = this.previewVm.bridge;
  private controllerReady: boolean = false;
  private lastLoadedRequestRevision: number = -1;
  private lastLoadedProjectRoot: string = '';
  private lastAppliedConfigRevision: number = -1;
  private previewTargetRevision: number = 0;
  @State private previewErrorMessage: string = '';
  @State private showWebPreview: boolean = false;

  private isReloading: boolean = false;
  private reloadScheduleTimer: number = -1;
  private lastInterceptAt: number = 0;
  private lastInterceptTarget: string = '';
  private uiChangeListener: () => void = () => {
    this.handlePreviewContentChanged();
  };

  aboutToAppear(): void {
    this.previewVm.onUiChanged(this.uiChangeListener);
    this.evaluatePreviewTarget();
  }

  aboutToDisappear(): void {
    this.previewVm.offUiChanged(this.uiChangeListener);
  }

  onPreviewRefreshKeyChanged(): void {
    this.handlePreviewContentChanged();
  }

  onPreviewStateChanged(): void {
    this.handlePreviewContentChanged();
  }

  private handlePreviewContentChanged(): void {
    if (this.previewState.projectRoot !== this.lastLoadedProjectRoot) {
      this.resetWebPreviewState();
      this.lastLoadedProjectRoot = this.previewState.projectRoot;
    }
    this.evaluatePreviewTarget();
  }

  private async evaluatePreviewTarget(): Promise<void> {
    const revision = ++this.previewTargetRevision;
    const shouldShowWeb = await this.previewVm.canLoadCurrentPage();
    if (revision !== this.previewTargetRevision) {
      return;
    }
    if (!shouldShowWeb) {
      if (this.previewState.pagePath.length > 0 && this.previewState.projectRoot.length > 0) {
        this.showWebPreview = true;
        this.previewErrorMessage = `页面不存在：${this.previewState.pagePath}`;
        return;
      }
      this.resetWebPreviewState();
      this.showWebPreview = false;
      return;
    }
    this.previewErrorMessage = '';
    const wasHidden = !this.showWebPreview;
    this.showWebPreview = true;
    if (wasHidden) {
      this.controllerReady = false;
      return;
    }
    this.scheduleReloadPreview();
    this.applyPreviewConfigIfNeeded();
  }

  private scheduleReloadPreview(): void {
    if (this.reloadScheduleTimer >= 0) {
      clearTimeout(this.reloadScheduleTimer);
    }
    this.reloadScheduleTimer = setTimeout(() => {
      this.reloadScheduleTimer = -1;
      this.reloadPreviewIfNeeded();
    }, 220);
  }

  private resetWebPreviewState(): void {
    this.controllerReady = false;
    this.lastLoadedRequestRevision = -1;
    this.lastAppliedConfigRevision = -1;
    this.previewErrorMessage = '';
    this.isReloading = false;
    this.previewVm.setLoading(false);
  }

  private ensureControllerReady(): void {
    if (!this.showWebPreview || this.controllerReady) {
      return;
    }
    this.controllerReady = true;
    this.reloadPreviewIfNeeded();
  }

  private reloadPreviewIfNeeded(): void {
    if (!this.showWebPreview || !this.controllerReady) {
      return;
    }
    if (this.previewState.projectRoot.length === 0 || !this.previewVm.hasPreviewPage()) {
      return;
    }
    if (this.previewState.loadRequestRevision === this.lastLoadedRequestRevision) {
      this.applyPreviewConfigIfNeeded();
      return;
    }
    if (this.isReloading) {
      return;
    }
    this.reloadPreview();
  }

  private applyPreviewConfigIfNeeded(): void {
    if (!this.showWebPreview || !this.controllerReady || this.isReloading) {
      return;
    }
    if (this.previewState.previewConfigRevision === this.lastAppliedConfigRevision) {
      return;
    }
    const configJson = this.previewVm.buildPreviewConfigJson();
    const script = `window.__protopeApplyPreviewConfig && window.__protopeApplyPreviewConfig(${configJson});`;
    try {
      this.controller.runJavaScript(script);
      this.lastAppliedConfigRevision = this.previewState.previewConfigRevision;
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'apply preview config failed: %{public}d', err.code);
    }
  }

  private reloadPreview(): void {
    this.previewErrorMessage = '';
    this.isReloading = true;
    const requestRevisionToLoad = this.previewState.loadRequestRevision;
    const projectRootToLoad = this.previewState.projectRoot;
    this.previewVm.setLoading(true);
    this.previewVm.buildPreviewHtml().then((html: string) => {
      if (!this.showWebPreview ||
        this.previewState.projectRoot !== projectRootToLoad ||
        this.previewState.loadRequestRevision !== requestRevisionToLoad) {
        return;
      }
      const baseUrl: string = this.previewVm.getBaseUrl();
      try {
        this.controller.loadData(html, 'text/html', 'UTF-8', baseUrl);
        this.lastLoadedRequestRevision = requestRevisionToLoad;
        this.lastLoadedProjectRoot = projectRootToLoad;
        this.lastAppliedConfigRevision = -1;
      } catch (error) {
        const err = error as BusinessError;
        this.previewErrorMessage = `预览加载失败：${err.code}`;
        hilog.error(DOMAIN, TAG, 'loadData failed: %{public}d', err.code);
      }
    }).catch((error: Error) => {
      if (!this.showWebPreview) {
        return;
      }
      this.previewErrorMessage = error.message.length > 0 ? error.message : '预览构建失败';
      this.lastLoadedRequestRevision = requestRevisionToLoad;
      this.lastLoadedProjectRoot = projectRootToLoad;
      hilog.error(DOMAIN, TAG, 'buildPreviewHtml failed: %{public}s', error.message);
    }).finally(() => {
      this.isReloading = false;
      this.previewVm.setLoading(false);
    });
  }

  private getToolbarPageLabel(): ResourceStr {
    if (this.previewState.pagePath.length > 0) {
      return this.previewState.pagePath;
    }
    return $r('app.string.preview_empty_page_label');
  }

  @Builder
  ToolbarButton(label: ResourceStr, active: boolean, action: () => void) {
    Button(label)
      .type(ButtonType.Normal)
      .fontSize(11)
      .height(28)
      .padding({ left: 8, right: 8 })
      .backgroundColor(active ? $r('app.color.accent') : $r('app.color.card_background'))
      .fontColor(active ? Color.White : $r('app.color.primary_text'))
      .onClick(action)
  }

  @Builder
  InternalToolbar() {
    Row({ space: 8 }) {
      Text(this.getToolbarPageLabel())
        .fontSize(12)
        .fontColor($r('app.color.primary_text'))
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
        .layoutWeight(1)
      if (this.showRequirementToolbar) {
        this.ToolbarButton(
          $r('app.string.preview_select_element'),
          this.previewState.selectElementMode,
          () => {
            this.previewVm.toggleSelectElementMode();
          }
        )
        this.ToolbarButton(
          $r('app.string.preview_add_requirement'),
          false,
          () => {
            this.onAddRequirementFromContext();
          }
        )
        this.ToolbarButton(
          $r('app.string.preview_requirement_markers'),
          this.previewState.requirementMarkersVisible,
          () => {
            this.previewVm.toggleRequirementMarkers();
          }
        )
      }
      if (this.previewState.hasOverride) {
        Text($r('app.string.preview_override_badge'))
          .fontSize(10)
          .fontColor('#E65100')
          .padding({ left: 6, right: 6, top: 2, bottom: 2 })
          .backgroundColor('#FFF3E0')
          .borderRadius(4)
      }
    }
    .width('100%')
    .height(36)
    .padding({ left: 12, right: 12 })
    .backgroundColor($r('app.color.page_background'))
  }

  @Builder
  NativeWelcomeView() {
    Column({ space: 12 }) {
      PreviewWelcomeLottie()

      Text($r('app.string.preview_welcome_title'))
        .fontSize(24)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
      Text($r('app.string.preview_welcome_subtitle'))
        .fontSize(14)
        .fontColor($r('app.color.secondary_text'))
        .textAlign(TextAlign.Center)
        .maxLines(3)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
      Text($r('app.string.preview_welcome_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .textAlign(TextAlign.Center)
        .maxLines(2)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .alignItems(HorizontalAlign.Center)
    .padding(32)
    .backgroundColor(this.fusedLayout ? Color.White : $r('app.color.page_background'))
  }

  @Builder
  WebPreviewView() {
    Stack() {
      Web({ src: 'about:blank', controller: this.controller })
        .width('100%')
        .height('100%')
        .backgroundColor(this.fusedLayout ? Color.White : $r('app.color.page_background'))
        .javaScriptAccess(true)
        .fileAccess(true)
        .domStorageAccess(true)
        .imageAccess(true)
        .onlineImageAccess(false)
        .zoomAccess(false)
        .javaScriptProxy({
          object: this.bridge,
          name: 'protopeNative',
          methodList: ['navigate', 'onPageReady', 'onElementSelected', 'onElementMenu', 'onPreviewContext'],
          controller: this.controller
        })
        .onLoadIntercept((event) => {
          const url: string = event.data.getRequestUrl();
          if (PreviewService.isExternalUrl(url)) {
            hilog.warn(DOMAIN, TAG, 'blocked external url: %{public}s', url);
            return true;
          }
          const targetPage = PreviewService.resolvePreviewNavigationUrl(url, this.previewState.projectRoot);
          if (targetPage.length > 0) {
            const now = Date.now();
            if (this.lastInterceptTarget === targetPage && now - this.lastInterceptAt < 250) {
              return true;
            }
            this.lastInterceptTarget = targetPage;
            this.lastInterceptAt = now;
            this.previewVm.navigateTo(targetPage);
            return true;
          }
          return false;
        })
        .onPageEnd(() => {
          this.applyPreviewConfigIfNeeded();
        })
        .onAppear(() => {
          this.ensureControllerReady();
        })
        .onControllerAttached(() => {
          this.ensureControllerReady();
        })
      if (this.previewErrorMessage.length > 0) {
        Column({ space: 8 }) {
          Text('预览加载失败')
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
          Text(this.previewErrorMessage)
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .textAlign(TextAlign.Center)
            .maxLines(3)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
        .alignItems(HorizontalAlign.Center)
        .padding(24)
        .backgroundColor($r('app.color.page_background'))
      }
    }
    .width('100%')
    .height('100%')
  }

  build() {
    Column() {
      if (this.showToolbar) {
        this.InternalToolbar()
      }
      Stack() {
        if (this.showWebPreview) {
          this.WebPreviewView()
        } else {
          this.NativeWelcomeView()
        }
      }
      .layoutWeight(1)
      .width('100%')
      .margin({ top: this.fusedLayout ? 8 : 0 })
      .padding({
        left: this.fusedLayout ? 0 : WORKSPACE_PREVIEW_INSET,
        right: this.fusedLayout ? 0 : WORKSPACE_PREVIEW_INSET,
        bottom: this.fusedLayout ? 0 : WORKSPACE_PREVIEW_INSET
      })
      .borderRadius(WORKSPACE_PANEL_RADIUS)
      .clip(true)
      .backgroundColor($r('app.color.page_background'))
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.fusedLayout ? Color.Transparent : $r('app.color.page_background'))
  }
}
