/** 工作区跳转专家页时暂停 teardown，返回后恢复会话 */
export class WorkspaceNavigationService {
  private static activeProjectPath: string = '';
  private static pausedForExpertChat: boolean = false;

  static markActiveProject(path: string): void {
    WorkspaceNavigationService.activeProjectPath = path;
  }

  static isActiveProject(path: string): boolean {
    return WorkspaceNavigationService.activeProjectPath.length > 0 &&
      WorkspaceNavigationService.activeProjectPath === path;
  }

  static setPausedForExpertChat(paused: boolean): void {
    WorkspaceNavigationService.pausedForExpertChat = paused;
  }

  static shouldPauseTeardown(): boolean {
    return WorkspaceNavigationService.pausedForExpertChat;
  }

  static clear(): void {
    WorkspaceNavigationService.activeProjectPath = '';
    WorkspaceNavigationService.pausedForExpertChat = false;
  }
}
