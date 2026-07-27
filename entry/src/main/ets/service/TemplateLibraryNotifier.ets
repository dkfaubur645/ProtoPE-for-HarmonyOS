/** 模板库变更通知（设置子窗口添加/删除模板后刷新启动页） */
export class TemplateLibraryNotifier {
  private static listeners: Array<() => void> = [];

  static subscribe(listener: () => void): void {
    TemplateLibraryNotifier.listeners.push(listener);
  }

  static unsubscribe(listener: () => void): void {
    const next: Array<() => void> = [];
    for (let i = 0; i < TemplateLibraryNotifier.listeners.length; i++) {
      if (TemplateLibraryNotifier.listeners[i] !== listener) {
        next.push(TemplateLibraryNotifier.listeners[i]);
      }
    }
    TemplateLibraryNotifier.listeners = next;
  }

  static notifyChanged(): void {
    for (let i = 0; i < TemplateLibraryNotifier.listeners.length; i++) {
      TemplateLibraryNotifier.listeners[i]();
    }
  }
}
