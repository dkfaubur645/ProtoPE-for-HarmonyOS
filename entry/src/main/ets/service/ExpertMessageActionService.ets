import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { pasteboard } from '@kit.BasicServicesKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { picker } from '@kit.CoreFileKit';
import { PACKAGES_TEMP_DIR } from '../common/shared/constants';
import { FileService } from './FileService';

const TAG: string = 'ExpertMessageActionService';
const DOMAIN: number = 0x0000;
const MAX_DOWNLOAD_BASENAME_LENGTH: number = 80;

/** 专家消息：复制 / 下载 Markdown / 删除 */
export class ExpertMessageActionService {
  private static abilityContext: common.UIAbilityContext | null = null;

  static initialize(context: common.UIAbilityContext): void {
    ExpertMessageActionService.abilityContext = context;
  }

  static async copyToClipboard(content: string): Promise<void> {
    if (content.length === 0) {
      throw new Error('内容为空，无法复制');
    }
    try {
      const systemPasteboard = pasteboard.getSystemPasteboard();
      const pasteData = pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, content);
      await systemPasteboard.setData(pasteData);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'copy failed: %{public}d', err.code);
      throw new Error('复制失败');
    }
  }

  static async downloadMarkdown(content: string, suggestedTitle: string): Promise<boolean> {
    if (content.length === 0) {
      throw new Error('内容为空，无法下载');
    }
    const fileName = ExpertMessageActionService.buildMarkdownFileName(suggestedTitle);
    let destination = await ExpertMessageActionService.pickMarkdownDestination(fileName);
    if (destination === null) {
      return false;
    }
    try {
      await ExpertMessageActionService.writeMarkdownToDestination(content, destination);
      return true;
    } catch (error) {
      if (!ExpertMessageActionService.isSaveDestinationError(error)) {
        throw ExpertMessageActionService.resolveDownloadError(error);
      }
      hilog.warn(DOMAIN, TAG, 'retry expert md download with new picker');
      destination = await ExpertMessageActionService.pickMarkdownDestination(fileName);
      if (destination === null) {
        return false;
      }
      await ExpertMessageActionService.writeMarkdownToDestination(content, destination);
      return true;
    }
  }

  private static createDocumentPicker(): picker.DocumentViewPicker {
    if (ExpertMessageActionService.abilityContext !== null) {
      return new picker.DocumentViewPicker(ExpertMessageActionService.abilityContext);
    }
    return new picker.DocumentViewPicker();
  }

  private static buildMarkdownFileName(suggestedTitle: string): string {
    let baseName = suggestedTitle.trim();
    if (baseName.length === 0) {
      baseName = '专家回复';
    }
    baseName = baseName.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim();
    if (baseName.length === 0) {
      baseName = '专家回复';
    }
    if (baseName.length > MAX_DOWNLOAD_BASENAME_LENGTH) {
      baseName = baseName.substring(0, MAX_DOWNLOAD_BASENAME_LENGTH).trim();
    }
    if (!baseName.toLowerCase().endsWith('.md')) {
      baseName = `${baseName}.md`;
    }
    return baseName;
  }

  private static async pickMarkdownDestination(fileName: string): Promise<string | null> {
    try {
      const documentPicker = ExpertMessageActionService.createDocumentPicker();
      const uris = await documentPicker.save({
        newFileNames: [fileName],
        fileSuffixChoices: ['.md']
      });
      if (uris.length === 0) {
        return null;
      }
      return uris[0];
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'pickMarkdownDestination failed: %{public}d', err.code);
      throw new Error(`选择保存位置失败: code=${err.code}`);
    }
  }

  private static async writeMarkdownToDestination(content: string, destination: string): Promise<void> {
    const tempPath = FileService.joinPath(
      FileService.getFilesDir(),
      PACKAGES_TEMP_DIR,
      `expert-${util.generateRandomUUID(true)}.md`
    );
    await FileService.mkdir(FileService.joinPath(FileService.getFilesDir(), PACKAGES_TEMP_DIR), true);
    try {
      await FileService.writeText(tempPath, content);
      await FileService.copyToUri(tempPath, destination);
    } finally {
      await FileService.removeRecursive(tempPath).catch(() => {
        hilog.warn(DOMAIN, TAG, 'temp md cleanup failed');
      });
    }
  }

  private static isSaveDestinationError(error: Object): boolean {
    if (!(error instanceof Error)) {
      return false;
    }
    const message = error.message;
    return message.indexOf('13900002') >= 0 ||
      message.indexOf('13000002') >= 0 ||
      message.indexOf('保存失败') >= 0 ||
      message.indexOf('导出文件为空') >= 0;
  }

  private static resolveDownloadError(error: Object): Error {
    if (error instanceof Error && error.message.length > 0) {
      return error;
    }
    const err = error as BusinessError;
    hilog.error(DOMAIN, TAG, 'download md failed: %{public}d', err.code);
    return new Error('下载失败');
  }
}
