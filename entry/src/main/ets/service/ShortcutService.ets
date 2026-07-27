import { hilog } from '@kit.PerformanceAnalysisKit';
import { SHORTCUTS_PREF_KEY } from '../common/shared/constants';
import { getDefaultShortcutMap, ShortcutActionId, ShortcutBinding, ShortcutMap } from '../model/ShortcutTypes';
import { PreferencesService } from './PreferencesService';

const TAG: string = 'ShortcutService';
const DOMAIN: number = 0x0000;

class ShortcutMapRecord {
  bindings: ShortcutBindingRecord[] = [];
}

class ShortcutBindingRecord {
  actionId: string = '';
  label: string = '';
  enabled: boolean = true;
}

/** 快捷键 Preferences 存储（M14） */
export class ShortcutService {
  static async load(): Promise<ShortcutMap> {
    const raw = await PreferencesService.readJson(SHORTCUTS_PREF_KEY, '{"bindings":[]}');
    try {
      const obj: ESObject = JSON.parse(raw) as ESObject;
      const bindingsValue: Object | undefined = obj['bindings'] as Object | undefined;
      if (bindingsValue === undefined || bindingsValue === null) {
        return getDefaultShortcutMap();
      }
      const bindingsJson = JSON.stringify(bindingsValue);
      const items: ESObject[] = JSON.parse(bindingsJson) as ESObject[];
      if (items.length === 0) {
        return getDefaultShortcutMap();
      }
      const map = new ShortcutMap();
      for (let i = 0; i < items.length; i++) {
        map.bindings.push(ShortcutService.parseBinding(items[i]));
      }
      return map;
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'load shortcuts failed, use defaults');
      return getDefaultShortcutMap();
    }
  }

  static async save(map: ShortcutMap): Promise<void> {
    const record = new ShortcutMapRecord();
    for (let i = 0; i < map.bindings.length; i++) {
      const item = new ShortcutBindingRecord();
      item.actionId = map.bindings[i].actionId;
      item.label = map.bindings[i].label;
      item.enabled = map.bindings[i].enabled;
      record.bindings.push(item);
    }
    await PreferencesService.writeJson(SHORTCUTS_PREF_KEY, JSON.stringify(record));
  }

  static findBinding(map: ShortcutMap, actionId: ShortcutActionId): ShortcutBinding | null {
    for (let i = 0; i < map.bindings.length; i++) {
      if (map.bindings[i].actionId === actionId) {
        return map.bindings[i];
      }
    }
    return null;
  }

  static matchesKeyEvent(label: string, ctrl: boolean, shift: boolean, keyCode: number): boolean {
    const normalized = label.toLowerCase();
    const wantsCtrl = normalized.indexOf('ctrl') >= 0 || normalized.indexOf('control') >= 0;
    const wantsShift = normalized.indexOf('shift') >= 0;
    if (wantsCtrl !== ctrl || wantsShift !== shift) {
      return false;
    }
    if (normalized.indexOf('enter') >= 0 && keyCode === 2054) {
      return true;
    }
    if (normalized.indexOf('s') >= 0 && keyCode === 2037) {
      return true;
    }
    if (normalized.indexOf('f1') >= 0 && keyCode === 2017) {
      return true;
    }
    if (normalized.indexOf('p') >= 0 && keyCode === 2032) {
      return true;
    }
    return false;
  }

  private static parseBinding(obj: ESObject): ShortcutBinding {
    const binding = new ShortcutBinding();
    const actionId = obj['actionId'] as string;
    binding.actionId = ShortcutService.parseActionId(actionId);
    binding.label = (obj['label'] as string) ?? '';
    binding.enabled = (obj['enabled'] as boolean) ?? true;
    return binding;
  }

  private static parseActionId(value: string): ShortcutActionId {
    if (value === 'sendChat' || value === 'openHelp' || value === 'togglePreviewMode') {
      return value;
    }
    return 'saveProject';
  }
}
