import { hilog } from '@kit.PerformanceAnalysisKit';
import { util } from '@kit.ArkTS';
import { fileUri, picker } from '@kit.CoreFileKit';
import { BusinessError } from '@kit.BasicServicesKit';
import {
  DEFAULT_REQUIREMENTS_JSON,
  PROTOPE_INTERNAL_DIR,
  REQUIREMENTS_ATTACHMENTS_DIR,
  REQUIREMENTS_FILENAME
} from '../common/shared/constants';
import {
  RequirementAttachment,
  RequirementItem,
  RequirementTargetScope,
  RequirementTargetType
} from '../model/RequirementTypes';
import { FileService } from './FileService';

const TAG: string = 'RequirementService';
const DOMAIN: number = 0x0000;
const REQUIREMENTS_VERSION: number = 1;
const MAX_ATTACHMENT_BYTES: number = 100 * 1024 * 1024;

/** 需求 CRUD 与附件，对齐 spec §9.3 / §13.4 */
export class RequirementService {
  static getRequirementsFilePath(projectRoot: string): string {
    return FileService.joinPath(projectRoot, PROTOPE_INTERNAL_DIR, REQUIREMENTS_FILENAME);
  }

  static getAttachmentsRoot(projectRoot: string): string {
    return FileService.joinPath(projectRoot, PROTOPE_INTERNAL_DIR, REQUIREMENTS_ATTACHMENTS_DIR);
  }

  static getAttachmentDir(projectRoot: string, requirementId: string): string {
    return FileService.joinPath(
      RequirementService.getAttachmentsRoot(projectRoot),
      requirementId
    );
  }

  static async ensureRequirementsFile(projectRoot: string): Promise<void> {
    const filePath = RequirementService.getRequirementsFilePath(projectRoot);
    if (!await FileService.exists(filePath)) {
      await FileService.writeText(filePath, DEFAULT_REQUIREMENTS_JSON);
    }
  }

  static async loadRequirements(projectRoot: string): Promise<RequirementItem[]> {
    await RequirementService.ensureRequirementsFile(projectRoot);
    const filePath = RequirementService.getRequirementsFilePath(projectRoot);
    try {
      const raw = await FileService.readText(filePath);
      return RequirementService.parseRequirementsJson(raw);
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'loadRequirements failed, return empty');
      return [];
    }
  }

  static async saveRequirements(projectRoot: string, items: RequirementItem[]): Promise<void> {
    await RequirementService.ensureRequirementsFile(projectRoot);
    const payload: ESObject = {
      'version': REQUIREMENTS_VERSION,
      'items': items
    };
    const filePath = RequirementService.getRequirementsFilePath(projectRoot);
    await FileService.writeText(filePath, JSON.stringify(payload, null, 2));
  }

  static parseRequirementsJson(raw: string): RequirementItem[] {
    try {
      const root: ESObject = JSON.parse(raw) as ESObject;
      const itemsField: ESObject = root['items'] as ESObject;
      if (itemsField === undefined || itemsField === null) {
        return [];
      }
      const itemsJson: string = JSON.stringify(itemsField);
      const records: ESObject[] = JSON.parse(itemsJson) as ESObject[];
      const result: RequirementItem[] = [];
      for (let i = 0; i < records.length; i++) {
        const normalized = RequirementService.normalizeItem(records[i]);
        if (normalized !== null) {
          result.push(normalized);
        }
      }
      return result;
    } catch (error) {
      return [];
    }
  }

  private static readString(obj: ESObject, key: string, fallback: string = ''): string {
    const value: ESObject = obj[key] as ESObject;
    if (typeof value === 'string') {
      return value;
    }
    return fallback;
  }

  private static readNumber(obj: ESObject, key: string, fallback: number): number {
    const value: ESObject = obj[key] as ESObject;
    if (typeof value === 'number') {
      return value;
    }
    return fallback;
  }

  private static readScope(obj: ESObject): RequirementTargetScope {
    const scope = RequirementService.readString(obj, 'targetScope', 'page');
    if (scope === 'modal' || scope === 'view' || scope === 'element') {
      return scope;
    }
    return 'page';
  }

  private static readTargetType(obj: ESObject): RequirementTargetType {
    const targetType = RequirementService.readString(obj, 'targetType', 'page');
    return targetType === 'element' ? 'element' : 'page';
  }

  private static normalizeItem(raw: ESObject): RequirementItem | null {
    const id = RequirementService.readString(raw, 'id');
    const pagePath = RequirementService.readString(raw, 'pagePath');
    if (id.length === 0 || pagePath.length === 0) {
      return null;
    }
    const item = new RequirementItem();
    item.id = id;
    item.pagePath = pagePath.replace(/\\/g, '/');
    item.targetType = RequirementService.readTargetType(raw);
    item.targetScope = RequirementService.readScope(raw);
    const selector = RequirementService.readString(raw, 'selector', 'body');
    item.selector = selector.length > 0 ? selector : 'body';
    const tagName = RequirementService.readString(raw, 'tagName');
    if (tagName.length > 0) {
      item.tagName = tagName;
    }
    const modalSelector = RequirementService.readString(raw, 'modalContainerSelector');
    if (modalSelector.length > 0) {
      item.modalContainerSelector = modalSelector;
    }
    const openTrigger = RequirementService.readString(raw, 'openTriggerSelector');
    if (openTrigger.length > 0) {
      item.openTriggerSelector = openTrigger;
    }
    const viewKey = RequirementService.readString(raw, 'viewContextKey');
    if (viewKey.length > 0) {
      item.viewContextKey = viewKey;
    }
    item.name = RequirementService.readString(raw, 'name');
    item.description = RequirementService.readString(raw, 'description');
    item.descriptionFormat =
      RequirementService.readString(raw, 'descriptionFormat') === 'plain' ? 'plain' : 'markdown';
    item.createdAt = RequirementService.readNumber(raw, 'createdAt', Date.now());
    item.updatedAt = RequirementService.readNumber(raw, 'updatedAt', item.createdAt);
    item.attachments = RequirementService.normalizeAttachments(raw['attachments'] as ESObject);
    return item;
  }

  private static normalizeAttachments(raw: ESObject): RequirementAttachment[] {
    if (raw === undefined || raw === null) {
      return [];
    }
    const attachmentsJson: string = JSON.stringify(raw);
    const entries: ESObject[] = JSON.parse(attachmentsJson) as ESObject[];
    const result: RequirementAttachment[] = [];
    for (let i = 0; i < entries.length; i++) {
      const entry: ESObject = entries[i];
      const id = RequirementService.readString(entry, 'id');
      const name = RequirementService.readString(entry, 'name');
      const path = RequirementService.readString(entry, 'path');
      if (id.length > 0 && name.length > 0 && path.length > 0) {
        const attachment = new RequirementAttachment();
        attachment.id = id;
        attachment.name = name;
        attachment.path = path.replace(/\\/g, '/');
        result.push(attachment);
      }
    }
    return result;
  }

  static async addAttachmentFromPicker(
    projectRoot: string,
    requirementId: string,
    existingNames: string[]
  ): Promise<RequirementAttachment | null> {
    const documentPicker = new picker.DocumentViewPicker();
    const uris: string[] = await documentPicker.select({ maxSelectNumber: 1 });
    if (uris.length === 0) {
      return null;
    }
    return await RequirementService.addAttachmentFromUri(projectRoot, requirementId, uris[0], existingNames);
  }

  static async addAttachmentFromUri(
    projectRoot: string,
    requirementId: string,
    srcUri: string,
    existingNames: string[]
  ): Promise<RequirementAttachment | null> {
    const uriObject = new fileUri.FileUri(srcUri);
    let srcName: string = uriObject.name;
    if (srcName.length === 0) {
      srcName = FileService.getBaseName(uriObject.path);
    }
    if (srcName.length === 0) {
      srcName = FileService.getBaseName(srcUri);
    }
    if (srcName.length === 0) {
      throw new Error('无法识别附件文件名');
    }

    const size = await RequirementService.resolveUriSize(srcUri, uriObject.path);
    if (size > MAX_ATTACHMENT_BYTES) {
      throw new Error('附件大小不能超过 100MB');
    }

    const fileName = RequirementService.uniqueAttachmentName(srcName, existingNames);
    const destDir = RequirementService.getAttachmentDir(projectRoot, requirementId);
    await FileService.mkdir(destDir, true);
    const destPath = FileService.joinPath(destDir, fileName);
    await FileService.copyFromUri(srcUri, destPath);

    const relativePath = FileService.joinPath(
      PROTOPE_INTERNAL_DIR,
      REQUIREMENTS_ATTACHMENTS_DIR,
      requirementId,
      fileName
    );
    const attachment = new RequirementAttachment();
    attachment.id = util.generateRandomUUID(true);
    attachment.name = fileName;
    attachment.path = relativePath;
    return attachment;
  }

  static async removeAttachment(projectRoot: string, attachmentPath: string): Promise<void> {
    const absPath = FileService.joinPath(projectRoot, attachmentPath);
    if (await FileService.exists(absPath)) {
      await FileService.removeRecursive(absPath);
    }
  }

  private static uniqueAttachmentName(baseName: string, existing: string[]): string {
    const nameSet = new Set<string>();
    for (let i = 0; i < existing.length; i++) {
      nameSet.add(existing[i]);
    }
    if (!nameSet.has(baseName)) {
      return baseName;
    }
    const dot = baseName.lastIndexOf('.');
    const stem = dot > 0 ? baseName.substring(0, dot) : baseName;
    const ext = dot > 0 ? baseName.substring(dot) : '';
    let index = 2;
    while (nameSet.has(`${stem} (${index})${ext}`)) {
      index++;
    }
    return `${stem} (${index})${ext}`;
  }

  private static async resolveUriSize(srcUri: string, sandboxPath: string): Promise<number> {
    if (sandboxPath.length > 0) {
      const size = await FileService.getFileSize(sandboxPath);
      if (size >= 0) {
        return size;
      }
    }
    try {
      const size = await FileService.getFileSize(srcUri);
      if (size >= 0) {
        return size;
      }
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'resolveUriSize failed: %{public}d', err.code);
    }
    return 0;
  }
}
