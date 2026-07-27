import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { fileIo as fs, fileUri } from '@kit.CoreFileKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { util } from '@kit.ArkTS';

const TAG: string = 'FileService';
const DOMAIN: number = 0x0000;

/** 沙箱文件读写封装，基于 @kit.CoreFileKit fileIo */
export class FileService {
  private static filesDir: string = '';

  static init(context: common.Context): void {
    FileService.filesDir = context.filesDir;
    hilog.info(DOMAIN, TAG, 'initialized, filesDir=%{public}s', FileService.filesDir);
  }

  static getFilesDir(): string {
    return FileService.filesDir;
  }

  static joinPath(...segments: string[]): string {
    const parts: string[] = [];
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (segment.length > 0) {
        parts.push(segment);
      }
    }
    return parts.join('/').replace(/\/+/g, '/');
  }

  static isSamePath(pathA: string, pathB: string): boolean {
    return pathA === pathB;
  }

  static async exists(path: string): Promise<boolean> {
    try {
      await fs.stat(path);
      return true;
    } catch (error) {
      return false;
    }
  }

  static async isFile(path: string): Promise<boolean> {
    try {
      const stat = await fs.stat(path);
      return stat.isFile();
    } catch (error) {
      return false;
    }
  }

  static async getFileSize(path: string): Promise<number> {
    try {
      const stat = await fs.stat(path);
      return stat.size;
    } catch (error) {
      return -1;
    }
  }

  static async mkdir(path: string, recursive: boolean = true): Promise<void> {
    try {
      await fs.mkdir(path, recursive);
    } catch (error) {
      const err = error as BusinessError;
      if (err.code !== 13900015) {
        hilog.error(DOMAIN, TAG, 'mkdir failed: %{public}s, code=%{public}d', path, err.code);
        throw new Error(`mkdir failed: ${path}, code=${err.code}`);
      }
    }
  }

  static async readText(path: string): Promise<string> {
    try {
      const file = await fs.open(path, fs.OpenMode.READ_ONLY);
      try {
        const stat = await fs.stat(file.fd);
        const buffer = new ArrayBuffer(stat.size);
        await fs.read(file.fd, buffer);
        const decoder = util.TextDecoder.create('utf-8', { ignoreBOM: true });
        return decoder.decodeToString(new Uint8Array(buffer), { stream: false });
      } finally {
        await fs.close(file.fd);
      }
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'readText failed: %{public}s, code=%{public}d', path, err.code);
      throw new Error(`readText failed: ${path}, code=${err.code}`);
    }
  }

  static async writeText(path: string, content: string): Promise<void> {
    try {
      const lastSlash = path.lastIndexOf('/');
      if (lastSlash > 0) {
        await FileService.mkdir(path.substring(0, lastSlash), true);
      }
      const file = await fs.open(path, fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
      try {
        // fileIo.write 接受 ArrayBuffer | string，不接受 Uint8Array
        await fs.write(file.fd, content);
      } finally {
        await fs.close(file.fd);
      }
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'writeText failed: %{public}s, code=%{public}d', path, err.code);
      throw new Error(`writeText failed: ${path}, code=${err.code}`);
    }
  }

  static async listDir(path: string): Promise<string[]> {
    try {
      return await fs.listFile(path);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'listDir failed: %{public}s, code=%{public}d', path, err.code);
      return [];
    }
  }

  static async isDirectory(path: string): Promise<boolean> {
    try {
      const stat = await fs.stat(path);
      return stat.isDirectory();
    } catch (error) {
      return false;
    }
  }

  static async ensureParentDir(filePath: string): Promise<void> {
    const lastSlash = filePath.lastIndexOf('/');
    if (lastSlash > 0) {
      await FileService.mkdir(filePath.substring(0, lastSlash), true);
    }
  }

  static async createEmptyFile(path: string): Promise<void> {
    try {
      await FileService.ensureParentDir(path);
      const file = await fs.open(path, fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
      await fs.close(file.fd);
    } catch (error) {
      const err = error as BusinessError;
      throw new Error(`createEmptyFile failed: ${path}, code=${err.code}`);
    }
  }

  static async renamePath(oldPath: string, newPath: string): Promise<void> {
    try {
      await FileService.ensureParentDir(newPath);
      await fs.rename(oldPath, newPath);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'rename failed: %{public}s -> %{public}s, code=%{public}d',
        oldPath, newPath, err.code);
      throw new Error(`rename failed: code=${err.code}`);
    }
  }

  static async removeRecursive(path: string): Promise<void> {
    try {
      const isDir = await FileService.isDirectory(path);
      if (isDir) {
        const children = await FileService.listDir(path);
        for (let i = 0; i < children.length; i++) {
          await FileService.removeRecursive(FileService.joinPath(path, children[i]));
        }
        await fs.rmdir(path);
      } else {
        await fs.unlink(path);
      }
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'removeRecursive failed: %{public}s, code=%{public}d', path, err.code);
      throw new Error(`remove failed: code=${err.code}`);
    }
  }

  /** 将 DocumentPicker / 沙箱 URI 复制到目标沙箱路径 */
  static async copyFromUri(srcUri: string, destPath: string): Promise<void> {
    await FileService.ensureParentDir(destPath);
    try {
      await FileService.copyByOpen(srcUri, destPath);
    } catch (firstError) {
      const err = firstError as BusinessError;
      hilog.warn(DOMAIN, TAG, 'copyByOpen uri failed: %{public}d, try path fallback', err.code);
      const uriObject = new fileUri.FileUri(srcUri);
      const sandboxPath: string = uriObject.path;
      if (sandboxPath.length > 0 && sandboxPath !== srcUri) {
        await FileService.copyByOpen(sandboxPath, destPath);
        return;
      }
      hilog.error(DOMAIN, TAG, 'copyFromUri failed: src=%{public}s dest=%{public}s code=%{public}d',
        srcUri, destPath, err.code);
      throw new Error(`copy failed: code=${err.code}`);
    }
  }

  /** 通过 open + copyFile(fd, fd) 复制（兼容 picker URI） */
  private static async copyByOpen(src: string, destPath: string): Promise<void> {
    const srcFile = await fs.open(src, fs.OpenMode.READ_ONLY);
    try {
      const destFile = await fs.open(destPath, fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
      try {
        await fs.copyFile(srcFile.fd, destFile.fd);
      } finally {
        await fs.close(destFile.fd);
      }
    } finally {
      await fs.close(srcFile.fd);
    }
  }

  static getBaseName(path: string): string {
    const lastSlash = path.lastIndexOf('/');
    if (lastSlash < 0) {
      return path;
    }
    return path.substring(lastSlash + 1);
  }

  /** DocumentPicker / docs 存储 URI，禁止 getUriFromPath 重建 */
  private static isDocumentPickerUri(uri: string): boolean {
    return uri.indexOf('docs/storage') >= 0 || uri.indexOf('file://docs/') >= 0;
  }

  private static getUriBaseName(uri: string): string {
    const withoutQuery = uri.split('?')[0];
    const lastSlash = withoutQuery.lastIndexOf('/');
    return lastSlash >= 0 ? withoutQuery.substring(lastSlash + 1) : withoutQuery;
  }

  /** 确保 DocumentPicker 返回的 URI/路径包含指定扩展名（用户改名时可能丢失后缀） */
  static ensureUriHasExtension(uri: string, extension: string): string {
    const normalizedExt = extension.startsWith('.') ? extension : `.${extension}`;
    const baseName = FileService.getUriBaseName(uri);
    if (baseName.length === 0) {
      return uri;
    }
    if (baseName.toLowerCase().endsWith(normalizedExt.toLowerCase())) {
      return uri;
    }
    let targetPath = uri;
    try {
      targetPath = new fileUri.FileUri(uri).path;
    } catch (_error) {
      if (FileService.isDocumentPickerUri(uri)) {
        return uri;
      }
      return `${uri}${normalizedExt}`;
    }
    const slashIndex = targetPath.lastIndexOf('/');
    const parent = slashIndex >= 0 ? targetPath.substring(0, slashIndex + 1) : '';
    const newPath = `${parent}${FileService.getBaseName(targetPath)}${normalizedExt}`;
    try {
      return fileUri.getUriFromPath(newPath);
    } catch (_error) {
      if (FileService.isDocumentPickerUri(uri)) {
        return uri;
      }
      return newPath;
    }
  }

  /** 复制文件（沙箱路径 → 沙箱路径） */
  static async copyFilePath(srcPath: string, destPath: string): Promise<void> {
    await FileService.ensureParentDir(destPath);
    const srcFile = await fs.open(srcPath, fs.OpenMode.READ_ONLY);
    try {
      const destFile = await fs.open(destPath, fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC);
      try {
        await fs.copyFile(srcFile.fd, destFile.fd);
      } finally {
        await fs.close(destFile.fd);
      }
    } finally {
      await fs.close(srcFile.fd);
    }
  }

  /** 沙箱文件复制到 DocumentPicker URI（缓冲写入，避免跨域 copyFile 失败导致 0KB） */
  static async copyToUri(srcPath: string, destUri: string): Promise<void> {
    if (!await FileService.exists(srcPath)) {
      throw new Error(`源文件不存在: ${srcPath}`);
    }
    const srcSize = await FileService.getFileSize(srcPath);
    if (srcSize <= 0) {
      throw new Error('源文件为空，无法导出');
    }
    const buffer = await FileService.readBinary(srcPath);
    if (buffer.byteLength <= 0) {
      throw new Error('读取源文件失败');
    }
    const writeModes: number[] = [
      fs.OpenMode.WRITE_ONLY | fs.OpenMode.TRUNC,
      fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC,
      fs.OpenMode.READ_WRITE | fs.OpenMode.CREATE | fs.OpenMode.TRUNC
    ];
    let lastCode: number = 0;
    let written = false;
    for (let i = 0; i < writeModes.length; i++) {
      try {
        const destFile = await fs.open(destUri, writeModes[i]);
        try {
          await fs.write(destFile.fd, buffer);
          written = true;
        } finally {
          await fs.close(destFile.fd);
        }
        if (written) {
          break;
        }
      } catch (error) {
        const err = error as BusinessError;
        lastCode = err.code;
        hilog.warn(DOMAIN, TAG, 'copyToUri open/write mode=%{public}d failed: code=%{public}d',
          writeModes[i], err.code);
      }
    }
    if (!written) {
      hilog.error(DOMAIN, TAG, 'copyToUri all modes failed: dest=%{public}s code=%{public}d', destUri, lastCode);
      throw new Error(`保存失败: code=${lastCode}`);
    }
    const destSize = await FileService.getUriFileSize(destUri);
    if (destSize <= 0) {
      throw new Error('导出文件为空，请重试');
    }
  }

  private static async readBinary(path: string): Promise<ArrayBuffer> {
    const file = await fs.open(path, fs.OpenMode.READ_ONLY);
    try {
      const stat = await fs.stat(file.fd);
      const buffer = new ArrayBuffer(stat.size);
      await fs.read(file.fd, buffer);
      return buffer;
    } finally {
      await fs.close(file.fd);
    }
  }

  private static async getUriFileSize(uri: string): Promise<number> {
    try {
      const file = await fs.open(uri, fs.OpenMode.READ_ONLY);
      try {
        const stat = await fs.stat(file.fd);
        return stat.size;
      } finally {
        await fs.close(file.fd);
      }
    } catch (error) {
      return -1;
    }
  }

  /** 递归复制目录（可选跳过条目名） */
  static async copyDirectory(
    srcDir: string,
    destDir: string,
    shouldSkip?: (name: string, isDirectory: boolean) => boolean
  ): Promise<void> {
    await FileService.mkdir(destDir, true);
    const names = await FileService.listDir(srcDir);
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const srcPath = FileService.joinPath(srcDir, name);
      const destPath = FileService.joinPath(destDir, name);
      const isDir = await FileService.isDirectory(srcPath);
      if (shouldSkip !== undefined && shouldSkip(name, isDir)) {
        continue;
      }
      if (isDir) {
        await FileService.copyDirectory(srcPath, destPath, shouldSkip);
      } else {
        await FileService.copyFilePath(srcPath, destPath);
      }
    }
  }
}
