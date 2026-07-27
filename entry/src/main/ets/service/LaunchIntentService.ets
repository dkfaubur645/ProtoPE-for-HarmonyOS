import { Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { PROTOPE_PACKAGE_EXT, PROTOPE_PREVIEW_EXT, PROTOPE_TEMPLATE_EXT } from '../common/shared/constants';

const TAG: string = 'LaunchIntentService';
const DOMAIN: number = 0x0000;

/** 解析外部打开 .protope / .protopep / .protopet 的启动 Intent */
export class LaunchIntentService {
  private static pendingPackageUri: string = '';
  private static listeners: Array<() => void> = [];

  static handleWant(want: Want): void {
    const uri = LaunchIntentService.extractPackageUri(want);
    if (uri.length === 0) {
      return;
    }
    LaunchIntentService.pendingPackageUri = uri;
    hilog.info(DOMAIN, TAG, 'pending package uri=%{public}s', uri);
    LaunchIntentService.notifyListeners();
  }

  static onPendingPackage(listener: () => void): void {
    LaunchIntentService.listeners.push(listener);
  }

  static clearListeners(): void {
    LaunchIntentService.listeners = [];
  }

  static consumePendingPackageUri(): string {
    const uri = LaunchIntentService.pendingPackageUri;
    LaunchIntentService.pendingPackageUri = '';
    return uri;
  }

  static hasPendingPackageUri(): boolean {
    return LaunchIntentService.pendingPackageUri.length > 0;
  }

  private static notifyListeners(): void {
    for (let i = 0; i < LaunchIntentService.listeners.length; i++) {
      LaunchIntentService.listeners[i]();
    }
  }

  private static extractPackageUri(want: Want): string {
    let candidate = '';
    if (want.uri !== undefined && want.uri !== null) {
      candidate = want.uri;
    }
    if (candidate.length === 0 && want.parameters !== undefined) {
      candidate = LaunchIntentService.readUriFromParameters(want.parameters as Record<string, Object>);
    }
    return LaunchIntentService.normalizePackageUri(candidate);
  }

  private static readUriFromParameters(params: Record<string, Object>): string {
    const keys: string[] = ['uri', 'ability.params.stream', 'fileUri'];
    for (let i = 0; i < keys.length; i++) {
      const value = params[keys[i]];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
      if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
        return value[0] as string;
      }
    }
    return '';
  }

  private static normalizePackageUri(raw: string): string {
    if (raw.length === 0) {
      return '';
    }
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'decode uri failed, use raw');
    }
    const lower = decoded.toLowerCase();
    if (lower.endsWith(PROTOPE_PACKAGE_EXT) ||
      lower.endsWith(PROTOPE_PREVIEW_EXT) ||
      lower.endsWith(PROTOPE_TEMPLATE_EXT)) {
      return raw;
    }
    return '';
  }
}
