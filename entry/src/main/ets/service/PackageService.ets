import { util } from '@kit.ArkTS';
import { zlib, BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  CHAT_HISTORY_FILENAME,
  DEFAULT_TEMPLATE_STYLE_SUMMARY,
  MANIFEST_FILENAME,
  META_PROJECT_FILENAME,
  PACKAGE_META_DIR,
  PACKAGE_PROTOTYPE_DIR,
  PACKAGES_STAGING_DIR,
  PACKAGES_TEMP_DIR,
  PROTOPE_INTERNAL_DIR,
  PROTOPE_META_FILENAME,
  PROTOPE_PACKAGE_EXPORTED_BY,
  PROTOPE_PACKAGE_EXT,
  PROTOPE_PACKAGE_FORMAT,
  PROTOPE_PACKAGE_VERSION,
  PROTOPE_PREVIEW_EXT,
  PROTOPE_TEMPLATE_EXT,
  TEMPLATE_METADATA_FILENAME,
  WORKSPACES_DIR
} from '../common/shared/constants';
import { shouldIgnoreEntry } from '../common/shared/fileRules';
import { MetaProjectSnapshot, ProtopePackageManifest } from '../model/PackageTypes';
import { ExportMode, ProjectMeta } from '../model/ProjectTypes';
import { ProtopeTemplateMetadata } from '../model/TemplateTypes';
import { AppState } from '../viewmodel/AppState';
import { FileService } from './FileService';
import { PackageTaskPool } from './PackageTaskPool';

const TAG: string = 'PackageService';
const DOMAIN: number = 0x0000;

/** .protope 包打包与导入，对齐 spec §8.2 / §8.4 / §14 */
export class PackageService {
  static shouldSkipPrototypeEntry(name: string, isDirectory: boolean): boolean {
    if (shouldIgnoreEntry(name)) {
      return true;
    }
    if (name.startsWith('.')) {
      return true;
    }
    if (isDirectory && name === 'node_modules') {
      return true;
    }
    return false;
  }

  static validateManifest(manifest: ProtopePackageManifest): void {
    if (manifest.format !== PROTOPE_PACKAGE_FORMAT) {
      throw new Error('无效的 .protope 包：format 不匹配');
    }
    if (manifest.version !== PROTOPE_PACKAGE_VERSION) {
      throw new Error(`不支持的包版本：${manifest.version}`);
    }
    if (manifest.exportMode !== 'edit' && manifest.exportMode !== 'preview' && manifest.exportMode !== 'template') {
      throw new Error('无效的 .protope 包：exportMode 无效');
    }
    if (manifest.project.id.length === 0 || manifest.project.name.length === 0) {
      throw new Error('无效的 .protope 包：缺少 project 信息');
    }
  }

  static async resolvePackageRoot(extractDir: string): Promise<string> {
    const directManifest = FileService.joinPath(extractDir, MANIFEST_FILENAME);
    if (await FileService.exists(directManifest)) {
      return extractDir;
    }
    const entries = await FileService.listDir(extractDir);
    if (entries.length === 1) {
      const subPath = FileService.joinPath(extractDir, entries[0]);
      if (await FileService.isDirectory(subPath)) {
        const nestedManifest = FileService.joinPath(subPath, MANIFEST_FILENAME);
        if (await FileService.exists(nestedManifest)) {
          return subPath;
        }
      }
    }
    throw new Error('无效的 .protope 包：未找到 manifest.json');
  }

  static buildManifest(
    meta: ProjectMeta,
    exportMode: ExportMode,
    template: ProtopeTemplateMetadata | null = null
  ): ProtopePackageManifest {
    const manifest = new ProtopePackageManifest();
    manifest.format = PROTOPE_PACKAGE_FORMAT;
    manifest.version = PROTOPE_PACKAGE_VERSION;
    manifest.exportMode = exportMode;
    manifest.exportedAt = new Date().toISOString();
    manifest.exportedBy = PROTOPE_PACKAGE_EXPORTED_BY;
    manifest.appVersion = AppState.APP_VERSION;
    manifest.project.id = meta.id;
    manifest.project.name = template !== null ? template.name : meta.name;
    manifest.project.createdAt = meta.createdAt;
    manifest.project.updatedAt = new Date().toISOString();
    if (template !== null && exportMode === 'template') {
      manifest.template = template;
    }
    return manifest;
  }

  private static shouldSkipMetaEntry(name: string, exportMode: ExportMode): boolean {
    if (name === CHAT_HISTORY_FILENAME && exportMode !== 'edit') {
      return true;
    }
    return false;
  }

  private static extensionForExportMode(exportMode: ExportMode): string {
    if (exportMode === 'preview') {
      return PROTOPE_PREVIEW_EXT;
    }
    if (exportMode === 'template') {
      return PROTOPE_TEMPLATE_EXT;
    }
    return PROTOPE_PACKAGE_EXT;
  }

  /**
   * 导出 .protope 包到沙箱临时 zip，再复制到目标 URI/路径。
   * @returns 最终 documentPath（URI 或路径）
   */
  static async exportPackage(
    meta: ProjectMeta,
    exportMode: ExportMode,
    destination: string,
    template: ProtopeTemplateMetadata | null = null
  ): Promise<string> {
    const stagingId = util.generateRandomUUID(true);
    const stagingRoot = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_STAGING_DIR,
      stagingId
    );
    const tempZipPath = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_TEMP_DIR,
      `${stagingId}.zip`
    );

    try {
      await FileService.mkdir(stagingRoot, true);
      await FileService.mkdir(FileService.joinPath(stagingRoot, PACKAGE_PROTOTYPE_DIR), true);
      await FileService.mkdir(FileService.joinPath(stagingRoot, PACKAGE_META_DIR), true);

      const prototypeDest = FileService.joinPath(stagingRoot, PACKAGE_PROTOTYPE_DIR);
      await FileService.copyDirectory(meta.path, prototypeDest, PackageService.shouldSkipPrototypeEntry);

      const internalSrc = FileService.joinPath(meta.path, PROTOPE_INTERNAL_DIR);
      const metaDest = FileService.joinPath(stagingRoot, PACKAGE_META_DIR);
      if (await FileService.exists(internalSrc)) {
        await FileService.copyDirectory(
          internalSrc,
          metaDest,
          (name: string, _isDirectory: boolean) => {
            return PackageService.shouldSkipMetaEntry(name, exportMode);
          }
        );
      }

      if (exportMode === 'template' && template !== null) {
        await FileService.writeText(
          FileService.joinPath(metaDest, TEMPLATE_METADATA_FILENAME),
          template.toJson()
        );
      }

      const snapshot = MetaProjectSnapshot.fromProjectMeta(meta);
      snapshot.exportMode = exportMode;
      snapshot.updatedAt = new Date().toISOString();
      if (template !== null && exportMode === 'template') {
        snapshot.name = template.name;
      }
      await FileService.writeText(
        FileService.joinPath(metaDest, META_PROJECT_FILENAME),
        snapshot.toJson()
      );

      const manifest = PackageService.buildManifest(meta, exportMode, template);
      await FileService.writeText(
        FileService.joinPath(stagingRoot, MANIFEST_FILENAME),
        manifest.toJson()
      );

      await FileService.mkdir(FileService.joinPath(FileService.getFilesDir(), PACKAGES_TEMP_DIR), true);
      await PackageTaskPool.compressDirectory(stagingRoot, tempZipPath);
      const zipSize = await FileService.getFileSize(tempZipPath);
      if (zipSize <= 0) {
        throw new Error('打包失败：压缩文件为空');
      }

      const normalizedDestination = FileService.ensureUriHasExtension(
        destination,
        PackageService.extensionForExportMode(exportMode)
      );
      await FileService.copyToUri(tempZipPath, normalizedDestination);

      meta.updatedAt = manifest.project.updatedAt;
      return normalizedDestination;
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'exportPackage failed: %{public}d', err.code);
      if (error instanceof Error && error.message.length > 0) {
        throw error;
      }
      throw new Error(`导出失败: code=${err.code}`);
    } finally {
      await FileService.removeRecursive(stagingRoot).catch(() => {
        hilog.warn(DOMAIN, TAG, 'staging cleanup failed');
      });
      await FileService.removeRecursive(tempZipPath).catch(() => {
        hilog.warn(DOMAIN, TAG, 'temp zip cleanup failed');
      });
    }
  }

  /**
   * 导出纯静态 HTML ZIP（prototype 文件置于 zip 根目录，无 manifest/meta）。
   */
  static async exportHtmlZip(meta: ProjectMeta, destination: string): Promise<string> {
    const stagingId = util.generateRandomUUID(true);
    const stagingRoot = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_STAGING_DIR,
      `html-${stagingId}`
    );
    const tempZipPath = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_TEMP_DIR,
      `${stagingId}.zip`
    );

    try {
      await FileService.mkdir(stagingRoot, true);
      await FileService.copyDirectory(meta.path, stagingRoot, PackageService.shouldSkipPrototypeEntry);
      await FileService.mkdir(FileService.joinPath(FileService.getFilesDir(), PACKAGES_TEMP_DIR), true);
      await PackageTaskPool.compressDirectory(stagingRoot, tempZipPath);
      const normalizedDestination = FileService.ensureUriHasExtension(destination, '.zip');
      await FileService.copyToUri(tempZipPath, normalizedDestination);
      return normalizedDestination;
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'exportHtmlZip failed: %{public}d', err.code);
      if (error instanceof Error && error.message.length > 0) {
        throw error;
      }
      throw new Error(`导出 HTML ZIP 失败: code=${err.code}`);
    } finally {
      await FileService.removeRecursive(stagingRoot).catch(() => {
        hilog.warn(DOMAIN, TAG, 'html staging cleanup failed');
      });
      await FileService.removeRecursive(tempZipPath).catch(() => {
        hilog.warn(DOMAIN, TAG, 'html temp zip cleanup failed');
      });
    }
  }

  /** 构建默认模板元数据（styleSummary 占位，AI 润色延后） */
  static buildDefaultTemplateMetadata(projectName: string, templateName: string): ProtopeTemplateMetadata {
    const metadata = new ProtopeTemplateMetadata();
    metadata.name = templateName.length > 0 ? templateName : projectName;
    metadata.description = '';
    metadata.styleSummary = DEFAULT_TEMPLATE_STYLE_SUMMARY;
    metadata.createdAt = new Date().toISOString();
    return metadata;
  }

  /**
   * 解压 .protope 包并导入为新工作区。
   * @param packagePath 沙箱内 zip 文件路径
   */
  static async importPackage(packagePath: string, documentUri: string | null = null): Promise<ProjectMeta> {
    const extractId = util.generateRandomUUID(true);
    const extractDir = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_TEMP_DIR,
      `extract-${extractId}`
    );

    try {
      await FileService.mkdir(extractDir, true);
      await PackageTaskPool.decompressPackage(packagePath, extractDir);

      const packageRoot = await PackageService.resolvePackageRoot(extractDir);
      const manifestRaw = await FileService.readText(FileService.joinPath(packageRoot, MANIFEST_FILENAME));
      const manifest = ProtopePackageManifest.fromJson(manifestRaw);
      PackageService.validateManifest(manifest);

      const prototypeSrc = FileService.joinPath(packageRoot, PACKAGE_PROTOTYPE_DIR);
      if (!await FileService.exists(prototypeSrc)) {
        throw new Error('无效的 .protope 包：缺少 prototype/ 目录');
      }

      const workspacePath = FileService.joinPath(
        FileService.getFilesDir(),
        WORKSPACES_DIR,
        manifest.project.id
      );

      if (await FileService.exists(workspacePath)) {
        await FileService.removeRecursive(workspacePath);
      }
      await FileService.mkdir(workspacePath, true);

      await FileService.copyDirectory(prototypeSrc, workspacePath);

      const metaSrc = FileService.joinPath(packageRoot, PACKAGE_META_DIR);
      const internalDest = FileService.joinPath(workspacePath, PROTOPE_INTERNAL_DIR);
      if (await FileService.exists(metaSrc)) {
        await FileService.mkdir(internalDest, true);
        await FileService.copyDirectory(metaSrc, internalDest, (name: string, _isDirectory: boolean) => {
          return PackageService.shouldSkipMetaEntry(name, manifest.exportMode);
        });
      } else {
        await FileService.mkdir(internalDest, true);
      }

      const meta = new ProjectMeta();
      meta.id = manifest.project.id;
      meta.name = manifest.project.name;
      meta.path = workspacePath;
      meta.documentPath = documentUri !== null ? documentUri : packagePath;
      meta.exportMode = manifest.exportMode === 'template' ? 'edit' : manifest.exportMode;
      meta.createdAt = manifest.project.createdAt;
      meta.updatedAt = new Date().toISOString();

      const metaProjectPath = FileService.joinPath(internalDest, META_PROJECT_FILENAME);
      if (await FileService.exists(metaProjectPath)) {
        const projectJsonRaw = await FileService.readText(metaProjectPath);
        const projectObj: ESObject = JSON.parse(projectJsonRaw) as ESObject;
        const mode = projectObj['exportMode'] as ExportMode;
        if (mode === 'edit' || mode === 'preview' || mode === 'template') {
          meta.exportMode = mode === 'template' ? 'edit' : mode;
        }
        const name = projectObj['name'] as string;
        if (name.length > 0) {
          meta.name = name;
        }
      }

      const metaPath = FileService.joinPath(workspacePath, PROTOPE_META_FILENAME);
      await FileService.writeText(metaPath, meta.toJson());

      hilog.info(DOMAIN, TAG, 'imported package id=%{public}s mode=%{public}s', meta.id, meta.exportMode);
      return meta;
    } catch (error) {
      if (error instanceof Error && error.message.length > 0) {
        throw error;
      }
      const err = error as BusinessError;
      throw new Error(`导入失败: code=${err.code}`);
    } finally {
      await FileService.removeRecursive(extractDir).catch(() => {
        hilog.warn(DOMAIN, TAG, 'extract cleanup failed');
      });
    }
  }

  /** 将 DocumentPicker URI 复制到沙箱临时路径供解压 */
  static async copyPackageUriToSandbox(uri: string): Promise<string> {
    const tempId = util.generateRandomUUID(true);
    const tempPath = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_TEMP_DIR,
      `import-${tempId}.zip`
    );
    await FileService.mkdir(FileService.joinPath(FileService.getFilesDir(), PACKAGES_TEMP_DIR), true);
    await FileService.copyFromUri(uri, tempPath);
    return tempPath;
  }
}
