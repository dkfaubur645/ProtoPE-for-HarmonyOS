import { zlib } from '@kit.BasicServicesKit';
import { taskpool } from '@kit.ArkTS';

/** TaskPool：后台解压包（避免阻塞 UI 线程） */
@Concurrent
async function decompressPackageTask(zipPath: string, extractDir: string): Promise<void> {
  await zlib.decompressFile(zipPath, extractDir);
}

/** TaskPool：后台压缩目录为 zip */
@Concurrent
async function compressDirectoryTask(sourceDir: string, zipPath: string): Promise<void> {
  await zlib.compressFile(sourceDir, zipPath, {
    level: zlib.CompressLevel.COMPRESS_LEVEL_DEFAULT_COMPRESSION
  });
}

export class PackageTaskPool {
  static async decompressPackage(zipPath: string, extractDir: string): Promise<void> {
    const task = new taskpool.Task(decompressPackageTask, zipPath, extractDir);
    await taskpool.execute(task);
  }

  static async compressDirectory(sourceDir: string, zipPath: string): Promise<void> {
    const task = new taskpool.Task(compressDirectoryTask, sourceDir, zipPath);
    await taskpool.execute(task);
  }
}
