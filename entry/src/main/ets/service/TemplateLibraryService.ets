import { util } from '@kit.ArkTS';
import { zlib } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  DEFAULT_TEMPLATE_STYLE_SUMMARY,
  MANIFEST_FILENAME,
  PACKAGE_META_DIR,
  PACKAGE_PROTOTYPE_DIR,
  PROTOPE_TEMPLATE_EXT,
  TEMPLATE_LIBRARY_DIR,
  TEMPLATE_LIBRARY_INDEX,
  TEMPLATE_METADATA_FILENAME,
  USER_DATA_DIR
} from '../common/shared/constants';
import { shouldIgnoreEntry } from '../common/shared/fileRules';
import { ProtopePackageManifest } from '../model/PackageTypes';
import { ProtopeTemplateMetadata, TemplateLibraryItem } from '../model/TemplateTypes';
import { FileService } from './FileService';
import { PackageService } from './PackageService';
import { TemplateLibraryNotifier } from './TemplateLibraryNotifier';

const TAG: string = 'TemplateLibraryService';
const DOMAIN: number = 0x0000;

class TemplateLibraryIndexRecord {
  items: TemplateLibraryItemRecord[] = [];
}

class TemplateLibraryItemRecord {
  id: string = '';
  fileName: string = '';
  filePath: string = '';
  sourcePath: string = '';
  name: string = '';
  description: string = '';
  styleSummary: string = '';
  createdAt: string = '';
  updatedAt: string = '';
  fileCount: number = 0;
}

/** 本机模板库：添加/删除 .protopet，基于模板创建项目 */
export class TemplateLibraryService {
  private static libraryDir(): string {
    return FileService.joinPath(FileService.getFilesDir(), USER_DATA_DIR, TEMPLATE_LIBRARY_DIR);
  }

  private static indexPath(): string {
    return FileService.joinPath(TemplateLibraryService.libraryDir(), TEMPLATE_LIBRARY_INDEX);
  }

  static async list(): Promise<TemplateLibraryItem[]> {
    await TemplateLibraryService.ensureReady();
    const items = await TemplateLibraryService.readIndex();
    let indexDirty = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].fileCount <= 0 && await FileService.exists(items[i].filePath)) {
        items[i].fileCount = await TemplateLibraryService.countPrototypeFiles(items[i].filePath);
        if (items[i].fileCount > 0) {
          indexDirty = true;
        }
      }
    }
    if (indexDirty) {
      await TemplateLibraryService.writeIndex(items);
    }
    return items;
  }

  static async addFromSandboxPath(sourcePath: string, sourceLabel: string = ''): Promise<TemplateLibraryItem> {
    await TemplateLibraryService.ensureReady();
    const metadata = await TemplateLibraryService.readTemplateMetadata(sourcePath);
    const now = new Date().toISOString();
    const id = util.generateRandomUUID(true);
    const fileName = `${id}${PROTOPE_TEMPLATE_EXT}`;
    const filePath = FileService.joinPath(TemplateLibraryService.libraryDir(), fileName);
    await FileService.copyFilePath(sourcePath, filePath);

    const item = new TemplateLibraryItem();
    item.id = id;
    item.fileName = fileName;
    item.filePath = filePath;
    item.sourcePath = sourceLabel.length > 0 ? sourceLabel : sourcePath;
    item.name = metadata.name;
    item.description = metadata.description;
    item.styleSummary = metadata.styleSummary;
    item.createdAt = metadata.createdAt.length > 0 ? metadata.createdAt : now;
    item.updatedAt = now;
    item.fileCount = await TemplateLibraryService.countPrototypeFiles(sourcePath);

    const items = await TemplateLibraryService.readIndex();
    items.unshift(item);
    await TemplateLibraryService.writeIndex(items);
    TemplateLibraryNotifier.notifyChanged();
    return item;
  }

  static async remove(id: string): Promise<void> {
    await TemplateLibraryService.ensureReady();
    const items = await TemplateLibraryService.readIndex();
    let target: TemplateLibraryItem | null = null;
    const next: TemplateLibraryItem[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        target = items[i];
      } else {
        next.push(items[i]);
      }
    }
    if (target !== null) {
      await FileService.removeRecursive(target.filePath).catch(() => {
        hilog.warn(DOMAIN, TAG, 'remove template file failed');
      });
    }
    await TemplateLibraryService.writeIndex(next);
    TemplateLibraryNotifier.notifyChanged();
  }

  static async findById(id: string): Promise<TemplateLibraryItem | null> {
    const items = await TemplateLibraryService.list();
    for (let i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        return items[i];
      }
    }
    return null;
  }

  private static async ensureReady(): Promise<void> {
    await FileService.mkdir(TemplateLibraryService.libraryDir(), true);
  }

  private static async readIndex(): Promise<TemplateLibraryItem[]> {
    const path = TemplateLibraryService.indexPath();
    if (!await FileService.exists(path)) {
      return [];
    }
    try {
      const raw = await FileService.readText(path);
      const obj: ESObject = JSON.parse(raw) as ESObject;
      const itemsValue: Object | undefined = obj['items'] as Object | undefined;
      if (itemsValue === undefined || itemsValue === null) {
        return [];
      }
      const itemsJson = JSON.stringify(itemsValue);
      const records: ESObject[] = JSON.parse(itemsJson) as ESObject[];
      const items: TemplateLibraryItem[] = [];
      for (let i = 0; i < records.length; i++) {
        items.push(TemplateLibraryService.parseItem(records[i]));
      }
      return items;
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'readIndex failed');
      return [];
    }
  }

  private static async writeIndex(items: TemplateLibraryItem[]): Promise<void> {
    const record = new TemplateLibraryIndexRecord();
    for (let i = 0; i < items.length; i++) {
      const itemRecord = new TemplateLibraryItemRecord();
      itemRecord.id = items[i].id;
      itemRecord.fileName = items[i].fileName;
      itemRecord.filePath = items[i].filePath;
      itemRecord.sourcePath = items[i].sourcePath;
      itemRecord.name = items[i].name;
      itemRecord.description = items[i].description;
      itemRecord.styleSummary = items[i].styleSummary;
      itemRecord.createdAt = items[i].createdAt;
      itemRecord.updatedAt = items[i].updatedAt;
      itemRecord.fileCount = items[i].fileCount;
      record.items.push(itemRecord);
    }
    await FileService.writeText(TemplateLibraryService.indexPath(), JSON.stringify(record));
  }

  private static parseItem(obj: ESObject): TemplateLibraryItem {
    const item = new TemplateLibraryItem();
    item.id = (obj['id'] as string) ?? '';
    item.fileName = (obj['fileName'] as string) ?? '';
    item.filePath = (obj['filePath'] as string) ?? '';
    item.sourcePath = (obj['sourcePath'] as string) ?? '';
    item.name = (obj['name'] as string) ?? '';
    item.description = (obj['description'] as string) ?? '';
    item.styleSummary = (obj['styleSummary'] as string) ?? DEFAULT_TEMPLATE_STYLE_SUMMARY;
    item.createdAt = (obj['createdAt'] as string) ?? '';
    item.updatedAt = (obj['updatedAt'] as string) ?? '';
    item.fileCount = (obj['fileCount'] as number) ?? 0;
    return item;
  }

  private static async countPrototypeFiles(sourcePath: string): Promise<number> {
    const extractId = util.generateRandomUUID(true);
    const extractDir = FileService.joinPath(
      FileService.getFilesDir(),
      USER_DATA_DIR,
      TEMPLATE_LIBRARY_DIR,
      `count-${extractId}`
    );
    try {
      await FileService.mkdir(extractDir, true);
      await zlib.decompressFile(sourcePath, extractDir);
      const packageRoot = await PackageService.resolvePackageRoot(extractDir);
      const prototypeSrc = FileService.joinPath(packageRoot, PACKAGE_PROTOTYPE_DIR);
      if (!await FileService.exists(prototypeSrc)) {
        return 0;
      }
      return await TemplateLibraryService.countFilesRecursive(prototypeSrc);
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'countPrototypeFiles failed');
      return 0;
    } finally {
      await FileService.removeRecursive(extractDir).catch(() => {
        hilog.warn(DOMAIN, TAG, 'count extract cleanup failed');
      });
    }
  }

  private static async countFilesRecursive(absDir: string): Promise<number> {
    let count = 0;
    const names = await FileService.listDir(absDir);
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      if (shouldIgnoreEntry(name)) {
        continue;
      }
      const childAbs = FileService.joinPath(absDir, name);
      if (await FileService.isDirectory(childAbs)) {
        count += await TemplateLibraryService.countFilesRecursive(childAbs);
      } else {
        count++;
      }
    }
    return count;
  }

  private static async readTemplateMetadata(sourcePath: string): Promise<ProtopeTemplateMetadata> {
    const extractId = util.generateRandomUUID(true);
    const extractDir = FileService.joinPath(
      FileService.getFilesDir(),
      USER_DATA_DIR,
      TEMPLATE_LIBRARY_DIR,
      `meta-${extractId}`
    );
    try {
      await FileService.mkdir(extractDir, true);
      await zlib.decompressFile(sourcePath, extractDir);
      const packageRoot = await PackageService.resolvePackageRoot(extractDir);
      let metadata = new ProtopeTemplateMetadata();
      const templatePath = FileService.joinPath(packageRoot, PACKAGE_META_DIR, TEMPLATE_METADATA_FILENAME);
      if (await FileService.exists(templatePath)) {
        metadata = ProtopeTemplateMetadata.fromJson(await FileService.readText(templatePath));
      } else {
        const manifestRaw = await FileService.readText(FileService.joinPath(packageRoot, MANIFEST_FILENAME));
        const manifest = ProtopePackageManifest.fromJson(manifestRaw);
        if (manifest.template !== null) {
          metadata = manifest.template;
        } else {
          metadata.name = manifest.project.name;
          metadata.styleSummary = DEFAULT_TEMPLATE_STYLE_SUMMARY;
          metadata.createdAt = manifest.exportedAt;
        }
      }
      if (metadata.styleSummary.length === 0) {
        metadata.styleSummary = DEFAULT_TEMPLATE_STYLE_SUMMARY;
      }
      return metadata;
    } finally {
      await FileService.removeRecursive(extractDir).catch(() => {
        hilog.warn(DOMAIN, TAG, 'metadata extract cleanup failed');
      });
    }
  }
}
