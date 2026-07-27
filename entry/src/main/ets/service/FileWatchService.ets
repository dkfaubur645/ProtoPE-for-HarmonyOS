import { fileIo as fs, WatchEvent } from '@kit.CoreFileKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG: string = 'FileWatchService';
const DOMAIN: number = 0x0000;
const WATCH_ALL_EVENTS: number = 0xfff;
const DEBOUNCE_MS: number = 300;
const POLL_INTERVAL_MS: number = 2000;

/** 工作区文件变更监听（watch 优先，失败时降级轮询），对齐 spec §16.3 */
export class FileWatchService {
  private static watcher: fs.Watcher | null = null;
  private static onChanged: (() => void) | null = null;
  private static debounceTimer: number = -1;
  private static pollTimer: number = -1;
  private static watchRoot: string = '';
  private static usePolling: boolean = false;

  static start(rootPath: string, onChanged: () => void): void {
    FileWatchService.stop();
    FileWatchService.onChanged = onChanged;
    FileWatchService.watchRoot = rootPath;
    FileWatchService.usePolling = false;

    try {
      const listener = (event: WatchEvent): void => {
        hilog.debug(DOMAIN, TAG, 'watch event: %{public}s', event.fileName);
        FileWatchService.scheduleRefresh();
      };
      FileWatchService.watcher = fs.createWatcher(rootPath, WATCH_ALL_EVENTS, listener);
      FileWatchService.watcher.start();
      hilog.info(DOMAIN, TAG, 'file watcher started: %{public}s', rootPath);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'createWatcher failed, fallback to polling: %{public}d', err.code);
      FileWatchService.usePolling = true;
      FileWatchService.pollTimer = setInterval(() => {
        FileWatchService.scheduleRefresh();
      }, POLL_INTERVAL_MS);
    }
  }

  private static scheduleRefresh(): void {
    if (FileWatchService.onChanged === null) {
      return;
    }
    if (FileWatchService.debounceTimer >= 0) {
      clearTimeout(FileWatchService.debounceTimer);
    }
    FileWatchService.debounceTimer = setTimeout(() => {
      FileWatchService.debounceTimer = -1;
      if (FileWatchService.onChanged !== null) {
        FileWatchService.onChanged();
      }
    }, DEBOUNCE_MS);
  }

  static stop(): void {
    if (FileWatchService.debounceTimer >= 0) {
      clearTimeout(FileWatchService.debounceTimer);
      FileWatchService.debounceTimer = -1;
    }
    if (FileWatchService.pollTimer >= 0) {
      clearInterval(FileWatchService.pollTimer);
      FileWatchService.pollTimer = -1;
    }
    if (FileWatchService.watcher !== null) {
      try {
        FileWatchService.watcher.stop();
      } catch (error) {
        hilog.warn(DOMAIN, TAG, 'watcher stop failed');
      }
      FileWatchService.watcher = null;
    }
    FileWatchService.onChanged = null;
    FileWatchService.watchRoot = '';
  }
}
