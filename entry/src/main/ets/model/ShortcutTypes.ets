/** 快捷键动作 ID */
export type ShortcutActionId =
  | 'saveProject'
  | 'sendChat'
  | 'openHelp'
  | 'togglePreviewMode';

/** 单条快捷键绑定 */
export class ShortcutBinding {
  actionId: ShortcutActionId = 'saveProject';
  /** 显示标签，如 Ctrl+S */
  label: string = '';
  enabled: boolean = true;
}

/** Preferences 存储的快捷键映射 */
export class ShortcutMap {
  bindings: ShortcutBinding[] = [];
}

/** 快捷键动作中文名称 */
export function getShortcutActionLabel(actionId: ShortcutActionId): ResourceStr {
  if (actionId === 'saveProject') {
    return $r('app.string.shortcut_action_save_project');
  }
  if (actionId === 'sendChat') {
    return $r('app.string.shortcut_action_send_chat');
  }
  if (actionId === 'openHelp') {
    return $r('app.string.shortcut_action_open_help');
  }
  return $r('app.string.shortcut_action_toggle_preview');
}

/** 默认快捷键（HarmonyOS 2in1 / 键盘场景） */
export function getDefaultShortcutMap(): ShortcutMap {
  const map = new ShortcutMap();
  const save = new ShortcutBinding();
  save.actionId = 'saveProject';
  save.label = 'Ctrl+S';
  save.enabled = true;
  const send = new ShortcutBinding();
  send.actionId = 'sendChat';
  send.label = 'Ctrl+Enter';
  send.enabled = true;
  const help = new ShortcutBinding();
  help.actionId = 'openHelp';
  help.label = 'F1';
  help.enabled = true;
  const preview = new ShortcutBinding();
  preview.actionId = 'togglePreviewMode';
  preview.label = 'Ctrl+Shift+P';
  preview.enabled = true;
  map.bindings = [save, send, help, preview];
  return map;
}
