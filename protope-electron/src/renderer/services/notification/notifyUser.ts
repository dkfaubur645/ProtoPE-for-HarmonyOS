export function notifyUser(title: string, body: string): void {
  if (document.visibilityState === 'visible' && document.hasFocus()) return
  void window.protope.showNotification({ title, body })
}
