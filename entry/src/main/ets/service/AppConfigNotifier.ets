/** 应用配置变更通知（设置页保存后刷新 AI / 联网搜索缓存） */
export class AppConfigNotifier {
  private static listeners: Array<() => void> = [];

  static subscribe(listener: () => void): void {
    AppConfigNotifier.listeners.push(listener);
  }

  static unsubscribe(listener: () => void): void {
    const next: Array<() => void> = [];
    for (let i = 0; i < AppConfigNotifier.listeners.length; i++) {
      if (AppConfigNotifier.listeners[i] !== listener) {
        next.push(AppConfigNotifier.listeners[i]);
      }
    }
    AppConfigNotifier.listeners = next;
  }

  static notifyChanged(): void {
    for (let i = 0; i < AppConfigNotifier.listeners.length; i++) {
      AppConfigNotifier.listeners[i]();
    }
  }
}
