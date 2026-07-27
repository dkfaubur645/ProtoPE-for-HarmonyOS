import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { WritePermissionChoice } from '../model/ChatTypes';

const TAG = 'WritePermissionService';
const STORE_NAME = 'protope_write_permission';
const KEY_PREFIX = 'project_';

/** M15：项目级 AI 写盘权限（始终允许持久化到 Preferences） */
export class WritePermissionService {
  private static instance: WritePermissionService | null = null;
  private context: common.UIAbilityContext | null = null;
  /** 本次会话内「本次允许」的项目根路径 */
  private sessionAllowedRoots: Set<string> = new Set();

  /** 开发阶段默认允许沙箱内写盘，避免权限 UI 阻塞 */
  static readonly AUTO_WRITE_SANDBOX: boolean = true;

  static getInstance(): WritePermissionService {
    if (WritePermissionService.instance === null) {
      WritePermissionService.instance = new WritePermissionService();
    }
    return WritePermissionService.instance;
  }

  initialize(context: common.UIAbilityContext): void {
    this.context = context;
  }

  /** 是否可直接写盘（始终允许或本次会话已允许） */
  async canWriteWithoutPrompt(projectRoot: string): Promise<boolean> {
    if (WritePermissionService.AUTO_WRITE_SANDBOX) {
      return true;
    }
    if (this.sessionAllowedRoots.has(projectRoot)) {
      return true;
    }
    const always = await this.isAlwaysAllowed(projectRoot);
    return always;
  }

  grantSessionOnce(projectRoot: string): void {
    this.sessionAllowedRoots.add(projectRoot);
  }

  async isAlwaysAllowed(projectRoot: string): Promise<boolean> {
    const store = await this.getStore();
    if (store === null) {
      return false;
    }
    try {
      const key = KEY_PREFIX + hashRoot(projectRoot);
      const value = await store.get(key, false);
      return value === true;
    } catch (_e) {
      return false;
    }
  }

  async applyChoice(projectRoot: string, choice: WritePermissionChoice): Promise<boolean> {
    if (choice === 'deny') {
      return false;
    }
    if (choice === 'once') {
      this.sessionAllowedRoots.add(projectRoot);
      return true;
    }
    if (choice === 'always') {
      this.sessionAllowedRoots.add(projectRoot);
      const store = await this.getStore();
      if (store !== null) {
        try {
          const key = KEY_PREFIX + hashRoot(projectRoot);
          await store.put(key, true);
          await store.flush();
        } catch (error) {
          const err = error as BusinessError;
          hilog.error(0x0000, TAG, 'persist always allow failed: %{public}d', err.code);
        }
      }
      return true;
    }
    return false;
  }

  clearSession(projectRoot: string): void {
    this.sessionAllowedRoots.delete(projectRoot);
  }

  private async getStore(): Promise<preferences.Preferences | null> {
    if (this.context === null) {
      return null;
    }
    try {
      return await preferences.getPreferences(this.context, STORE_NAME);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(0x0000, TAG, 'getPreferences failed: %{public}d', err.code);
      return null;
    }
  }
}

function hashRoot(root: string): string {
  let hash = 0;
  for (let i = 0; i < root.length; i++) {
    hash = ((hash << 5) - hash) + root.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
