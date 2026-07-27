const MODIFIER_ALIASES = new Set(['CmdOrCtrl', 'Command', 'Cmd', 'Control', 'Ctrl'])
const ALT_ALIASES = new Set(['Alt', 'Option'])

const KEY_ALIASES: Record<string, string> = {
  ' ': 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Escape: 'Esc'
}

export function normalizeShortcutKey(key: string): string {
  if (key === ',') return ','
  if (KEY_ALIASES[key]) return KEY_ALIASES[key]
  if (key.length === 1) return key.toUpperCase()
  return key
}

export function parseAccelerator(accelerator: string): {
  ctrlOrMeta: boolean
  alt: boolean
  shift: boolean
  key: string
} {
  const parts = accelerator
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) {
    return { ctrlOrMeta: false, alt: false, shift: false, key: '' }
  }

  const key = parts[parts.length - 1]
  return {
    ctrlOrMeta: parts.some((part) => MODIFIER_ALIASES.has(part)),
    alt: parts.some((part) => ALT_ALIASES.has(part)),
    shift: parts.includes('Shift'),
    key
  }
}

export function eventToAccelerator(event: KeyboardEvent): string {
  const parts: string[] = []
  if (event.metaKey || event.ctrlKey) parts.push('CmdOrCtrl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  parts.push(normalizeShortcutKey(event.key))
  return parts.join('+')
}

export function matchesAccelerator(
  event: KeyboardEvent,
  accelerator: string,
  isMac: boolean
): boolean {
  const trimmed = accelerator.trim()
  if (!trimmed) return false

  const { ctrlOrMeta, alt, shift, key } = parseAccelerator(trimmed)
  const modPressed = isMac ? event.metaKey : event.ctrlKey

  if (ctrlOrMeta !== modPressed) return false
  if (alt !== event.altKey) return false
  if (shift !== event.shiftKey) return false

  if (!ctrlOrMeta && !alt && !shift) {
    if (event.metaKey || event.ctrlKey || event.altKey) return false
  }

  const eventKey = normalizeShortcutKey(event.key)
  const targetKey = normalizeShortcutKey(key)
  return eventKey === targetKey
}

export function formatAcceleratorDisplay(accelerator: string, isMac: boolean): string {
  if (!accelerator.trim()) return '未设置'

  return accelerator
    .split('+')
    .map((part) => part.trim())
    .map((part) => {
      switch (part) {
        case 'CmdOrCtrl':
          return isMac ? '⌘' : 'Ctrl'
        case 'Command':
        case 'Cmd':
          return '⌘'
        case 'Control':
        case 'Ctrl':
          return 'Ctrl'
        case 'Shift':
          return isMac ? '⇧' : 'Shift'
        case 'Alt':
        case 'Option':
          return isMac ? '⌥' : 'Alt'
        case ',':
          return ','
        case 'Enter':
          return 'Enter'
        case 'Space':
          return 'Space'
        case 'Esc':
          return 'Esc'
        default:
          return part
      }
    })
    .join(isMac ? '' : '+')
}
