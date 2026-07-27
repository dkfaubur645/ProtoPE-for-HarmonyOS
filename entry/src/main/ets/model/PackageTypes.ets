import { ExportMode, ProjectMeta } from './ProjectTypes';
import { ProtopeTemplateMetadata } from './TemplateTypes';

/** manifest.project 字段 */
export class ProtopePackageProjectInfo {
  id: string = '';
  name: string = '';
  createdAt: string = '';
  updatedAt: string = '';
}

/** manifest.json 序列化载体（避免嵌套 object literal） */
class ProtopePackageManifestRecord {
  format: string = '';
  version: number = 0;
  exportMode: ExportMode = 'edit';
  exportedAt: string = '';
  exportedBy: string = '';
  appVersion: string = '';
  project: ProtopePackageProjectInfo = new ProtopePackageProjectInfo();
  template?: ProtopeTemplateMetadataRecord = undefined;
}

class ProtopeTemplateMetadataRecord {
  name: string = '';
  description?: string = '';
  styleSummary: string = '';
  createdAt: string = '';
}

/** meta/project.json 序列化载体 */
class MetaProjectSnapshotRecord {
  id: string = '';
  name: string = '';
  exportMode: ExportMode = 'edit';
  createdAt: string = '';
  updatedAt: string = '';
}

/** manifest.json 结构，对齐 spec §14.2 */
export class ProtopePackageManifest {
  format: string = 'protope-package';
  version: number = 1;
  exportMode: ExportMode = 'edit';
  exportedAt: string = '';
  exportedBy: string = 'ProtoPE';
  appVersion: string = '';
  project: ProtopePackageProjectInfo = new ProtopePackageProjectInfo();
  template: ProtopeTemplateMetadata | null = null;

  static fromJson(raw: string): ProtopePackageManifest {
    const obj: ESObject = JSON.parse(raw) as ESObject;
    const manifest = new ProtopePackageManifest();
    manifest.format = obj['format'] as string;
    manifest.version = obj['version'] as number;
    manifest.exportMode = obj['exportMode'] as ExportMode;
    manifest.exportedAt = obj['exportedAt'] as string;
    manifest.exportedBy = obj['exportedBy'] as string;
    manifest.appVersion = obj['appVersion'] as string;
    const projectObj: ESObject = obj['project'] as ESObject;
    manifest.project.id = projectObj['id'] as string;
    manifest.project.name = projectObj['name'] as string;
    manifest.project.createdAt = projectObj['createdAt'] as string;
    manifest.project.updatedAt = projectObj['updatedAt'] as string;
    const templateValue: Object | undefined = obj['template'] as Object | undefined;
    if (templateValue !== undefined && templateValue !== null) {
      const templateObj: ESObject = templateValue as ESObject;
      const metadata = new ProtopeTemplateMetadata();
      metadata.name = (templateObj['name'] as string) ?? '';
      const description = templateObj['description'] as string;
      metadata.description = description !== undefined && description !== null ? description : '';
      metadata.styleSummary = (templateObj['styleSummary'] as string) ?? '';
      metadata.createdAt = (templateObj['createdAt'] as string) ?? '';
      manifest.template = metadata;
    }
    return manifest;
  }

  toJson(): string {
    const record = new ProtopePackageManifestRecord();
    record.format = this.format;
    record.version = this.version;
    record.exportMode = this.exportMode;
    record.exportedAt = this.exportedAt;
    record.exportedBy = this.exportedBy;
    record.appVersion = this.appVersion;
    record.project.id = this.project.id;
    record.project.name = this.project.name;
    record.project.createdAt = this.project.createdAt;
    record.project.updatedAt = this.project.updatedAt;
    if (this.template !== null) {
      const templateRecord = new ProtopeTemplateMetadataRecord();
      templateRecord.name = this.template.name;
      if (this.template.description.length > 0) {
        templateRecord.description = this.template.description;
      }
      templateRecord.styleSummary = this.template.styleSummary;
      templateRecord.createdAt = this.template.createdAt;
      record.template = templateRecord;
    }
    return JSON.stringify(record);
  }
}

/** meta/project.json 快照（不含 path / documentPath） */
export class MetaProjectSnapshot {
  id: string = '';
  name: string = '';
  exportMode: ExportMode = 'edit';
  createdAt: string = '';
  updatedAt: string = '';

  static fromProjectMeta(meta: ProjectMeta): MetaProjectSnapshot {
    const snapshot = new MetaProjectSnapshot();
    snapshot.id = meta.id;
    snapshot.name = meta.name;
    snapshot.exportMode = meta.exportMode;
    snapshot.createdAt = meta.createdAt;
    snapshot.updatedAt = meta.updatedAt;
    return snapshot;
  }

  toJson(): string {
    const record = new MetaProjectSnapshotRecord();
    record.id = this.id;
    record.name = this.name;
    record.exportMode = this.exportMode;
    record.createdAt = this.createdAt;
    record.updatedAt = this.updatedAt;
    return JSON.stringify(record);
  }
}
