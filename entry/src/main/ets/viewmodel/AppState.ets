import { ExportMode, ProjectMeta } from '../model/ProjectTypes';

/** 应用版本号，与 AppScope/app.json5 versionName 保持一致 */
const APP_VERSION: string = '1.0.2';
/** 目标 HarmonyOS API 版本 */
const API_VERSION: string = '6.1.1(24)';

/**
 * 全局应用状态，持有当前项目与 exportMode。
 */
@Observed
export class AppStateModel {
  appVersion: string = APP_VERSION;
  apiVersion: string = API_VERSION;
  isProjectOpen: boolean = false;
  currentProject: ProjectMeta | null = null;
  exportMode: ExportMode = 'edit';
  prototypeFiles: string[] = [];
  /** 基于模板创建时注入 AI 的风格摘要 */
  templateStyleSummary: string = '';
}

export class AppState {
  static readonly APP_VERSION: string = APP_VERSION;
  static readonly API_VERSION: string = API_VERSION;

  private static instance: AppStateModel = new AppStateModel();

  static getInstance(): AppStateModel {
    return AppState.instance;
  }

  static reset(): void {
    AppState.instance = new AppStateModel();
  }

  static setCurrentProject(meta: ProjectMeta, prototypeFiles: string[], templateStyleSummary: string = ''): void {
    const state = AppState.getInstance();
    state.currentProject = meta;
    state.exportMode = meta.exportMode;
    state.isProjectOpen = true;
    state.prototypeFiles = prototypeFiles;
    state.templateStyleSummary = templateStyleSummary;
  }

  static clearCurrentProject(): void {
    const state = AppState.getInstance();
    state.currentProject = null;
    state.exportMode = 'edit';
    state.isProjectOpen = false;
    state.prototypeFiles = [];
    state.templateStyleSummary = '';
  }
}
