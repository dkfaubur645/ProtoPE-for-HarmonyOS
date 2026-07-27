import { common } from '@kit.AbilityKit';
import { picker } from '@kit.CoreFileKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  PROTOPE_META_FILENAME,
  PROTOPE_PACKAGE_EXT,
  PROTOPE_PREVIEW_EXT,
  PROTOPE_TEMPLATE_EXT
} from '../common/shared/constants';
import { assertCanEdit } from '../common/shared/projectPermissions';
import { ProtopeTemplateMetadata, TemplateLibraryItem } from '../model/TemplateTypes';
import { ProjectMeta, RecentProjectEntry } from '../model/ProjectTypes';
import { PackageService } from '../service/PackageService';
import { ProjectService } from '../service/ProjectService';
import { FileService } from '../service/FileService';
import { TemplateLibraryService } from '../service/TemplateLibraryService';
import { AppState } from './AppState';
import { PreviewViewModel } from './PreviewViewModel';
import { RequirementViewModel } from './RequirementViewModel';

const TAG: string = 'ProjectViewModel';
const DOMAIN: number = 0x0000;

/** 首页项目操作 ViewModel */
export class ProjectViewModel {
  private static instance: ProjectViewModel | null = null;
  private abilityContext: common.UIAbilityContext | null = null;

  static getInstance(): ProjectViewModel {
    if (ProjectViewModel.instance === null) {
      ProjectViewModel.instance = new ProjectViewModel();
    }
    return ProjectViewModel.instance;
  }

  initialize(context: common.UIAbilityContext): void {
    this.abilityContext = context;
  }

  private createDocumentPicker(): picker.DocumentViewPicker {
    if (this.abilityContext !== null) {
      return new picker.DocumentViewPicker(this.abilityContext);
    }
    return new picker.DocumentViewPicker();
  }

  async loadRecentProjects(): Promise<RecentProjectEntry[]> {
    return await ProjectService.getRecentProjects();
  }

  async removeRecentProject(projectPath: string): Promise<void> {
    await ProjectService.removeRecentProject(projectPath);
  }

  async createBlankProject(): Promise<ProjectMeta> {
    const switchResult = await ProjectService.prepareProjectSwitch();
    if (!switchResult.allowed) {
      throw new Error(switchResult.reason.length > 0 ? switchResult.reason : '无法切换项目');
    }
    const meta = await ProjectService.createBlankProject();
    const files = await ProjectService.listPrototypeFiles(meta.path);
    AppState.setCurrentProject(meta, files);
    return meta;
  }

  async openProject(workspacePath: string): Promise<ProjectMeta> {
    const switchResult = await ProjectService.prepareProjectSwitch();
    if (!switchResult.allowed) {
      throw new Error(switchResult.reason.length > 0 ? switchResult.reason : '无法切换项目');
    }
    const meta = await ProjectService.openProject(workspacePath);
    const files = await ProjectService.listPrototypeFiles(meta.path);
    AppState.setCurrentProject(meta, files);
    return meta;
  }

  /** 通过 DocumentPicker 打开 .protope / .protopep / .protopet 包 */
  async pickAndImportPackage(): Promise<ProjectMeta | null> {
    try {
      const documentPicker = this.createDocumentPicker();
      const uris = await documentPicker.select({
        maxSelectNumber: 1,
        fileSuffixFilters: ['.protope', '.protopep', '.protopet']
      });
      if (uris.length === 0) {
        return null;
      }
      return await this.importPackageFromUri(uris[0]);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'pickAndImportPackage failed: %{public}d', err.code);
      throw new Error(`打开项目包失败: ${err.code}`);
    }
  }

  async importPackageFromUri(uri: string): Promise<ProjectMeta> {
    const switchResult = await ProjectService.prepareProjectSwitch();
    if (!switchResult.allowed) {
      throw new Error(switchResult.reason.length > 0 ? switchResult.reason : '无法切换项目');
    }
    const sandboxPath = await PackageService.copyPackageUriToSandbox(uri);
    const meta = await PackageService.importPackage(sandboxPath, uri);
    await ProjectService.registerImportedProject(meta);
    const files = await ProjectService.listPrototypeFiles(meta.path);
    AppState.setCurrentProject(meta, files);
    return meta;
  }

  /** 保存当前项目为 .protope 包（spec §8.4） */
  async saveCurrentProject(): Promise<ProjectMeta> {
    const state = AppState.getInstance();
    const project = state.currentProject;
    if (project === null) {
      throw new Error('无打开的项目');
    }
    assertCanEdit(project.exportMode);

    await this.prepareWorkspaceForExport();

    let destination: string | null = project.documentPath;
    if (destination !== null && destination.length > 0 &&
      !ProjectViewModel.pathHasExtension(destination, PROTOPE_PACKAGE_EXT)) {
      destination = null;
      project.documentPath = null;
    }
    if (destination === null || destination.length === 0) {
      destination = await this.pickSaveDestination(project.name);
      if (destination === null) {
        throw new Error('已取消保存');
      }
    }

    try {
      const documentPath = await PackageService.exportPackage(project, 'edit', destination);
      project.documentPath = documentPath;
      project.exportMode = 'edit';
      await ProjectService.updateProjectMeta(project);
      AppState.setCurrentProject(project, state.prototypeFiles);
      hilog.info(DOMAIN, TAG, 'saved project to %{public}s', documentPath);
      return project;
    } catch (error) {
      if (ProjectViewModel.isSaveDestinationError(error)) {
        hilog.warn(DOMAIN, TAG, 'retry save with new picker, invalid destination');
        project.documentPath = null;
        const picked = await this.pickSaveDestination(project.name);
        if (picked === null) {
          throw new Error('已取消保存');
        }
        const documentPath = await PackageService.exportPackage(project, 'edit', picked);
        project.documentPath = documentPath;
        project.exportMode = 'edit';
        await ProjectService.updateProjectMeta(project);
        AppState.setCurrentProject(project, state.prototypeFiles);
        hilog.info(DOMAIN, TAG, 'saved project to %{public}s', documentPath);
        return project;
      }
      throw new Error(ProjectViewModel.resolveErrorMessage(error, '保存失败'));
    }
  }

  private static resolveErrorMessage(error: Object, fallback: string): string {
    if (error instanceof Error && error.message.length > 0) {
      return error.message;
    }
    return fallback;
  }

  private static pathHasExtension(path: string, extension: string): boolean {
    const normalizedExt = extension.startsWith('.') ? extension : `.${extension}`;
    const cleanPath = path.split('?')[0];
    return cleanPath.toLowerCase().endsWith(normalizedExt.toLowerCase());
  }

  private static isSaveDestinationError(error: Object): boolean {
    if (!(error instanceof Error)) {
      return false;
    }
    const message = error.message;
    return message.indexOf('13900002') >= 0 ||
      message.indexOf('13000002') >= 0 ||
      message.indexOf('保存失败') >= 0;
  }

  /** 导出只读预览包 .protopep（不含 chat-history） */
  async exportPreviewPackage(): Promise<string> {
    const project = ProjectViewModel.requireCurrentProject();
    assertCanEdit(project.exportMode);
    await this.prepareWorkspaceForExport();
    const destination = await this.pickExportDestination(
      project.name,
      PROTOPE_PREVIEW_EXT,
      PROTOPE_PREVIEW_EXT
    );
    if (destination === null) {
      throw new Error('已取消导出');
    }
    const path = await PackageService.exportPackage(project, 'preview', destination);
    hilog.info(DOMAIN, TAG, 'exported preview package to %{public}s', path);
    return path;
  }

  /** 导出模板包 .protopet（含 template.json 与 styleSummary 占位） */
  async exportTemplatePackage(templateName: string): Promise<string> {
    const project = ProjectViewModel.requireCurrentProject();
    assertCanEdit(project.exportMode);
    await this.prepareWorkspaceForExport();
    const template = PackageService.buildDefaultTemplateMetadata(project.name, templateName);
    const destination = await this.pickExportDestination(
      template.name,
      PROTOPE_TEMPLATE_EXT,
      PROTOPE_TEMPLATE_EXT
    );
    if (destination === null) {
      throw new Error('已取消导出');
    }
    const path = await PackageService.exportPackage(project, 'template', destination, template);
    hilog.info(DOMAIN, TAG, 'exported template package to %{public}s', path);
    return path;
  }

  /** 导出 HTML ZIP（纯静态站点，无 meta） */
  async exportHtmlZip(): Promise<string> {
    const project = ProjectViewModel.requireCurrentProject();
    assertCanEdit(project.exportMode);
    await this.prepareWorkspaceForExport();
    const destination = await this.pickHtmlZipDestination(project.name);
    if (destination === null) {
      throw new Error('已取消导出');
    }
    const path = await PackageService.exportHtmlZip(project, destination);
    hilog.info(DOMAIN, TAG, 'exported html zip to %{public}s', path);
    return path;
  }

  private async prepareWorkspaceForExport(): Promise<void> {
    await PreviewViewModel.getInstance().flushOverridesToDisk();
    await RequirementViewModel.getInstance().persistAll();
  }

  private static requireCurrentProject(): ProjectMeta {
    const project = AppState.getInstance().currentProject;
    if (project === null) {
      throw new Error('无打开的项目');
    }
    return project;
  }

  private async pickSaveDestination(projectName: string): Promise<string | null> {
    return await this.pickExportDestination(
      projectName,
      PROTOPE_PACKAGE_EXT,
      PROTOPE_PACKAGE_EXT
    );
  }

  private async pickExportDestination(
    projectName: string,
    extension: string,
    suffixChoice: string
  ): Promise<string | null> {
    try {
      const documentPicker = this.createDocumentPicker();
      let fileName = projectName;
      if (!fileName.endsWith(extension)) {
        fileName = `${fileName}${extension}`;
      }
      const uris = await documentPicker.save({
        newFileNames: [fileName],
        fileSuffixChoices: [suffixChoice]
      });
      if (uris.length === 0) {
        return null;
      }
      return uris[0];
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'pickExportDestination failed: %{public}d', err.code);
      return null;
    }
  }

  private async pickHtmlZipDestination(projectName: string): Promise<string | null> {
    try {
      const documentPicker = this.createDocumentPicker();
      let fileName = projectName;
      if (!fileName.endsWith('.zip')) {
        fileName = `${fileName}.zip`;
      }
      const uris = await documentPicker.save({
        newFileNames: [fileName],
        fileSuffixChoices: ['.zip']
      });
      if (uris.length === 0) {
        return null;
      }
      return uris[0];
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'pickHtmlZipDestination failed: %{public}d', err.code);
      return null;
    }
  }

  refreshPrototypeFiles(): void {
    const state = AppState.getInstance();
    const project = state.currentProject;
    if (project === null) {
      return;
    }
    ProjectService.listPrototypeFiles(project.path).then((files: string[]) => {
      state.prototypeFiles = files;
    });
  }

  async loadTemplateLibrary(): Promise<TemplateLibraryItem[]> {
    return await TemplateLibraryService.list();
  }

  async addTemplateFromPicker(): Promise<TemplateLibraryItem | null> {
    try {
      const documentPicker = this.createDocumentPicker();
      const uris = await documentPicker.select({
        maxSelectNumber: 1,
        fileSuffixFilters: [PROTOPE_TEMPLATE_EXT]
      });
      if (uris.length === 0) {
        return null;
      }
      const sandboxPath = await PackageService.copyPackageUriToSandbox(uris[0]);
      return await TemplateLibraryService.addFromSandboxPath(sandboxPath, uris[0]);
    } catch (error) {
      const message = error instanceof Error && error.message.length > 0 ? error.message : '添加模板失败';
      hilog.error(DOMAIN, TAG, 'addTemplateFromPicker failed: %{public}s', message);
      throw new Error(message);
    }
  }

  async removeTemplate(templateId: string): Promise<void> {
    await TemplateLibraryService.remove(templateId);
  }

  /** 基于模板库条目创建新项目，并注入 styleSummary */
  async createProjectFromTemplate(templateId: string): Promise<ProjectMeta> {
    const switchResult = await ProjectService.prepareProjectSwitch();
    if (!switchResult.allowed) {
      throw new Error(switchResult.reason.length > 0 ? switchResult.reason : '无法切换项目');
    }
    const item = await TemplateLibraryService.findById(templateId);
    if (item === null) {
      throw new Error('模板不存在');
    }
    const meta = await PackageService.importPackage(item.filePath, null);
    meta.documentPath = null;
    await FileService.writeText(
      FileService.joinPath(meta.path, PROTOPE_META_FILENAME),
      meta.toJson()
    );
    await ProjectService.registerImportedProject(meta);
    const files = await ProjectService.listPrototypeFiles(meta.path);
    AppState.setCurrentProject(meta, files, item.styleSummary);
    return meta;
  }
}
