import { DEFAULT_SHORTCUTS, type ShortcutMap } from '@shared/shortcuts/defaults'

let runtimeShortcuts: ShortcutMap = { ...DEFAULT_SHORTCUTS }

export function setRuntimeShortcuts(shortcuts: ShortcutMap): void {
  runtimeShortcuts = { ...shortcuts }
}

export function getRuntimeShortcut(id: keyof ShortcutMap): string {
  return runtimeShortcuts[id] ?? DEFAULT_SHORTCUTS[id]
}

export function getRuntimeShortcuts(): ShortcutMap {
  return { ...runtimeShortcuts }
}
