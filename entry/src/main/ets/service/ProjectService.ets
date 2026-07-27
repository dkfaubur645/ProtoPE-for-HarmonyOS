import { util } from '@kit.ArkTS';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  DEFAULT_PROJECT_NAME,
  DEFAULT_CHAT_HISTORY_JSON,
  DEFAULT_REQUIREMENTS_JSON,
  CHAT_HISTORY_FILENAME,
  MAX_RECENT_PROJECTS,
  PROTOPE_INTERNAL_DIR,
  PROTOPE_META_FILENAME,
  RECENT_PROJECTS_FILENAME,
  REQUIREMENTS_FILENAME,
  WORKSPACES_DIR
} from '../common/shared/constants';
import { getDefaultProjectFiles } from '../common/shared/defaultProjectFiles';
import {
  ProjectMeta,
  ProjectSwitchResult,
  RecentProjectEntry,
  RecentProjectsStore
} from '../model/ProjectTypes';
import { FileService } from './FileService';
import { PreferencesService } from './PreferencesService';
import { ChatViewModel } from '../viewmodel/ChatViewModel';

const TAG: string = 'ProjectService';
const DOMAIN: number = 0x0000;

/** 项目生命周期服务，对齐 spec §8.1 / M02 */
export class ProjectService {
  /**
   * 新建空白项目：UUID 工作区 + .protope 元数据（不再预置欢迎页 HTML，预览空状态由 ArkUI 承接）
   * 业务流程对齐 spec §8.1
   */
  static async createBlankProject(): Promise<ProjectMeta> {
    const projectId = util.generateRandomUUID(true);
    const workspacePath = FileService.joinPath(FileService.getFilesDir(), WORKSPACES_DIR, projectId);
    const now = new Date().toISOString();

    await FileService.mkdir(workspacePath, true);
    await FileService.mkdir(FileService.joinPath(workspacePath, PROTOPE_INTERNAL_DIR), true);
    await FileService.writeText(
      FileService.joinPath(workspacePath, PROTOPE_INTERNAL_DIR, CHAT_HISTORY_FILENAME),
      DEFAULT_CHAT_HISTORY_JSON
    );
    await FileService.writeText(
      FileService.joinPath(workspacePath, PROTOPE_INTERNAL_DIR, REQUIREMENTS_FILENAME),
      DEFAULT_REQUIREMENTS_JSON
    );

    const defaultFiles = getDefaultProjectFiles();
    for (let i = 0; i < defaultFiles.length; i++) {
      const file = defaultFiles[i];
      const filePath = FileService.joinPath(workspacePath, file.relativePath);
      await FileService.writeText(filePath, file.content);
    }

    const meta = new ProjectMeta();
    meta.id = projectId;
    meta.name = DEFAULT_PROJECT_NAME;
    meta.path = workspacePath;
    meta.documentPath = null;
    meta.exportMode = 'edit';
    meta.createdAt = now;
    meta.updatedAt = now;

    const metaPath = FileService.joinPath(workspacePath, PROTOPE_META_FILENAME);
    await FileService.writeText(metaPath, meta.toJson());
    await ProjectService.addRecentProject(meta);

    hilog.info(DOMAIN, TAG, 'created blank project id=%{public}s path=%{public}s', meta.id, meta.path);
    return meta;
  }

  /** 打开已有工作区，加载 ProjectMeta */
  static async openProject(workspacePath: string): Promise<ProjectMeta> {
    const metaPath = FileService.joinPath(workspacePath, PROTOPE_META_FILENAME);
    const metaExists = await FileService.exists(metaPath);
    if (!metaExists) {
      throw new Error('未找到 .protope.json，请选择有效的工作区');
    }

    const raw = await FileService.readText(metaPath);
    const meta = ProjectMeta.fromJson(raw);
    meta.path = workspacePath;
    meta.updatedAt = new Date().toISOString();
    await FileService.writeText(metaPath, meta.toJson());
    await ProjectService.addRecentProject(meta);

    hilog.info(DOMAIN, TAG, 'opened project id=%{public}s name=%{public}s', meta.id, meta.name);
    return meta;
  }

  /** 持久化工作区 ProjectMeta */
  static async updateProjectMeta(meta: ProjectMeta): Promise<void> {
    meta.updatedAt = new Date().toISOString();
    const metaPath = FileService.joinPath(meta.path, PROTOPE_META_FILENAME);
    await FileService.writeText(metaPath, meta.toJson());
    await ProjectService.addRecentProject(meta);
  }

  /** 导入包后注册到最近项目 */
  static async registerImportedProject(meta: ProjectMeta): Promise<void> {
    await ProjectService.addRecentProject(meta);
  }

  /** 读取最近项目列表 */
  static async getRecentProjects(): Promise<RecentProjectEntry[]> {
    try {
      const raw = await PreferencesService.readJson(
        RECENT_PROJECTS_FILENAME.replace('.json', ''),
        '{"projects":[]}'
      );
      const store = RecentProjectsStore.fromJson(raw);
      const valid: RecentProjectEntry[] = [];
      for (let i = 0; i < store.projects.length; i++) {
        const entry = store.projects[i];
        const metaPath = FileService.joinPath(entry.path, PROTOPE_META_FILENAME);
        const exists = await FileService.exists(metaPath);
        if (exists) {
          valid.push(entry);
        }
      }
      return valid;
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'getRecentProjects failed: %{public}d', err.code);
      return [];
    }
  }

  /** 写入最近项目列表（去重、按时间排序、截断） */
  static async addRecentProject(meta: ProjectMeta): Promise<void> {
    const now = new Date().toISOString();
    const raw = await PreferencesService.readJson(
      RECENT_PROJECTS_FILENAME.replace('.json', ''),
      '{"projects":[]}'
    );
    const store = RecentProjectsStore.fromJson(raw);
    const newEntry = RecentProjectEntry.fromMeta(meta, now);

    const filtered: RecentProjectEntry[] = [];
    for (let i = 0; i < store.projects.length; i++) {
      if (store.projects[i].path !== meta.path) {
        filtered.push(store.projects[i]);
      }
    }
    filtered.unshift(newEntry);

    const trimmed: RecentProjectEntry[] = [];
    const limit = filtered.length < MAX_RECENT_PROJECTS ? filtered.length : MAX_RECENT_PROJECTS;
    for (let i = 0; i < limit; i++) {
      trimmed.push(filtered[i]);
    }

    const newStore = new RecentProjectsStore();
    newStore.projects = trimmed;
    await PreferencesService.writeJson(RECENT_PROJECTS_FILENAME.replace('.json', ''), newStore.toJson());
  }

  /** 从最近项目列表移除记录（不删除磁盘项目文件） */
  static async removeRecentProject(projectPath: string): Promise<void> {
    if (projectPath.length === 0) {
      return;
    }
    const raw = await PreferencesService.readJson(
      RECENT_PROJECTS_FILENAME.replace('.json', ''),
      '{"projects":[]}'
    );
    const store = RecentProjectsStore.fromJson(raw);
    const filtered: RecentProjectEntry[] = [];
    for (let i = 0; i < store.projects.length; i++) {
      if (store.projects[i].path !== projectPath) {
        filtered.push(store.projects[i]);
      }
    }
    const newStore = new RecentProjectsStore();
    newStore.projects = filtered;
    await PreferencesService.writeJson(RECENT_PROJECTS_FILENAME.replace('.json', ''), newStore.toJson());
  }

  /** 项目切换前拦截：AI 流式生成中不可切换（spec §8.7） */
  static async prepareProjectSwitch(): Promise<ProjectSwitchResult> {
    const result = new ProjectSwitchResult();
    result.isStreaming = ChatViewModel.getInstance().uiState.isStreaming;
    if (result.isStreaming) {
      result.allowed = false;
      result.reason = 'AI 正在生成中，请等待完成或停止后再切换项目';
    }
    return result;
  }

  /** 列出工作区根目录下的原型文件名（排除内部目录） */
  static async listPrototypeFiles(workspacePath: string): Promise<string[]> {
    const names = await FileService.listDir(workspacePath);
    const visible: string[] = [];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      if (name.startsWith('.')) {
        continue;
      }
      const fullPath = FileService.joinPath(workspacePath, name);
      const isDir = await FileService.isDirectory(fullPath);
      if (!isDir) {
        visible.push(name);
      }
    }
    visible.sort();
    return visible;
  }

  /** 递归列出所有 HTML 页面（画布概览，spec §7.4） */
  static async listHtmlPages(workspacePath: string): Promise<string[]> {
    const pages: string[] = [];
    await ProjectService.collectHtmlPages(workspacePath, '', pages, 100);
    pages.sort();
    return pages;
  }

  private static async collectHtmlPages(
    absDir: string,
    relPrefix: string,
    pages: string[],
    limit: number
  ): Promise<void> {
    if (pages.length >= limit) {
      return;
    }
    const names = await FileService.listDir(absDir);
    for (let i = 0; i < names.length; i++) {
      if (pages.length >= limit) {
        return;
      }
      const name = names[i];
      if (name.startsWith('.') || name === PROTOPE_INTERNAL_DIR) {
        continue;
      }
      const childAbs = FileService.joinPath(absDir, name);
      const childRel = relPrefix.length === 0 ? name : FileService.joinPath(relPrefix, name);
      const isDir = await FileService.isDirectory(childAbs);
      if (isDir) {
        await ProjectService.collectHtmlPages(childAbs, childRel, pages, limit);
      } else if (name.toLowerCase().endsWith('.html') || name.toLowerCase().endsWith('.htm')) {
        pages.push(childRel);
      }
    }
  }
}
