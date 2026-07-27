/** 预览模式：page 单页 | canvas 画布（Phase 4+） */
export type PreviewMode = 'page' | 'canvas';

/** 工作区 Tab 对应的预览交互模式 */
export type PreviewInteractionMode = 'create' | 'requirements' | 'preview';

/** 内存覆盖条目，对齐 spec §12.4 setOverride */
export class ContentOverride {
  relativePath: string = '';
  content: string = '';

  constructor(relativePath: string, content: string) {
    this.relativePath = relativePath;
    this.content = content;
  }
}

/** 注入 Web 预览的运行时配置 */
export class PreviewRuntimeConfig {
  mode: PreviewInteractionMode = 'create';
  selectElement: boolean = false;
  markersVisible: boolean = false;
  markers: Object[] = [];
  highlight: Object | null = null;
}

/** 预览 UI 状态 */
@Observed
export class PreviewUiState {
  pagePath: string = '';
  previewMode: PreviewMode = 'page';
  projectRoot: string = '';
  contentRevision: number = 0;
  loadRequestRevision: number = 0;
  isLoading: boolean = false;
  hasOverride: boolean = false;
  interactionMode: PreviewInteractionMode = 'create';
  selectElementMode: boolean = false;
  requirementMarkersVisible: boolean = false;
  previewConfigRevision: number = 0;
  canvasPages: string[] = [];
}
