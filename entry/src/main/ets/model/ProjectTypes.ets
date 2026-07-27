/** 项目导出模式，对齐 spec §4.2 */
export type ExportMode = 'edit' | 'preview' | 'template';

/** 工作区根目录 `.protope.json` 结构，对齐 spec §9.2 */
export class ProjectMeta {
  id: string = '';
  name: string = '';
  path: string = '';
  documentPath: string | null = null;
  exportMode: ExportMode = 'edit';
  createdAt: string = '';
  updatedAt: string = '';

  static fromJson(raw: string): ProjectMeta {
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const meta = new ProjectMeta();
    meta.id = obj['id'] as string;
    meta.name = obj['name'] as string;
    meta.path = obj['path'] as string;
    meta.documentPath = (obj['documentPath'] as string | null) ?? null;
    meta.exportMode = (obj['exportMode'] as ExportMode) ?? 'edit';
    meta.createdAt = obj['createdAt'] as string;
    meta.updatedAt = obj['updatedAt'] as string;
    return meta;
  }

  toJson(): string {
    return JSON.stringify({
      id: this.id,
      name: this.name,
      path: this.path,
      documentPath: this.documentPath,
      exportMode: this.exportMode,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    });
  }
}

/** 最近打开项目条目 */
export class RecentProjectEntry {
  id: string = '';
  name: string = '';
  path: string = '';
  exportMode: ExportMode = 'edit';
  lastOpenedAt: string = '';

  static fromMeta(meta: ProjectMeta, lastOpenedAt: string): RecentProjectEntry {
    const entry = new RecentProjectEntry();
    entry.id = meta.id;
    entry.name = meta.name;
    entry.path = meta.path;
    entry.exportMode = meta.exportMode;
    entry.lastOpenedAt = lastOpenedAt;
    return entry;
  }
}

/** recent-projects.json 根结构 */
export class RecentProjectsStore {
  projects: RecentProjectEntry[] = [];

  static fromJson(raw: string): RecentProjectsStore {
    const store = new RecentProjectsStore();
    const root: ESObject = JSON.parse(raw) as ESObject;
    const projectsField: ESObject = root['projects'] as ESObject;
    if (projectsField === undefined || projectsField === null) {
      return store;
    }
    const projectsJson: string = JSON.stringify(projectsField);
    const items: ESObject[] = JSON.parse(projectsJson) as ESObject[];
    for (let i = 0; i < items.length; i++) {
      const item: ESObject = items[i];
      const entry = new RecentProjectEntry();
      entry.id = item['id'] as string;
      entry.name = item['name'] as string;
      entry.path = item['path'] as string;
      entry.exportMode = (item['exportMode'] as ExportMode) ?? 'edit';
      entry.lastOpenedAt = item['lastOpenedAt'] as string;
      store.projects.push(entry);
    }
    return store;
  }

  toJson(): string {
    const projects: ESObject[] = [];
    for (let i = 0; i < this.projects.length; i++) {
      const entry = this.projects[i];
      projects.push({
        id: entry.id,
        name: entry.name,
        path: entry.path,
        exportMode: entry.exportMode,
        lastOpenedAt: entry.lastOpenedAt
      });
    }
    return JSON.stringify({ projects: projects });
  }
}

/** 项目切换拦截结果 */
export class ProjectSwitchResult {
  allowed: boolean = true;
  reason: string = '';
  isStreaming: boolean = false;
}

/** 默认原型文件条目 */
export class DefaultProjectFile {
  relativePath: string = '';
  content: string = '';

  constructor(relativePath: string, content: string) {
    this.relativePath = relativePath;
    this.content = content;
  }
}
