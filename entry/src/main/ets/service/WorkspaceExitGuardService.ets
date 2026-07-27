/** 工作区退出守卫：由 Workspace 注册，供返回按钮与窗口关闭事件复用 */
export class WorkspaceExitGuardService {
  private static confirmHandler: (() => Promise<boolean>) | null = null;

  static registerConfirmHandler(handler: () => Promise<boolean>): void {
    WorkspaceExitGuardService.confirmHandler = handler;
  }

  static unregister(): void {
    WorkspaceExitGuardService.confirmHandler = null;
  }

  /** @returns true 表示允许离开；false 表示用户取消或保存失败 */
  static async confirmExitIfNeeded(): Promise<boolean> {
    if (WorkspaceExitGuardService.confirmHandler === null) {
      return true;
    }
    return await WorkspaceExitGuardService.confirmHandler();
  }
}
