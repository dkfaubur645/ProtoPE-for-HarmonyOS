export type StartupSection = 'create' | 'recent'

export type StartupActionId =
  | StartupSection
  | 'open'
  | 'expert'
  | 'diagram'
  | 'help'
  | 'settings'

export interface StartupMenuItem {
  id: StartupActionId
  label: string
  iconUrl: string
}
