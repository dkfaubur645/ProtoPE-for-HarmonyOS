import type { ProjectMeta } from './project'
import type { ProtopeTemplateMetadata } from './template'

export type ProtopeExportMode = 'preview' | 'edit' | 'template'

export interface ProtopePackageProjectInfo {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export interface ProtopePackageManifest {
  format: 'protope-package'
  version: 1
  exportMode: ProtopeExportMode
  exportedAt: string
  exportedBy: string
  appVersion: string
  project: ProtopePackageProjectInfo
  template?: ProtopeTemplateMetadata
}

export interface ExportProjectPayload {
  mode: ProtopeExportMode
  template?: ProtopeTemplateMetadata
}

export interface ImportProjectResult {
  meta: ProjectMeta
  exportMode: ProtopeExportMode
}

export type OpenProjectResult = ImportProjectResult
