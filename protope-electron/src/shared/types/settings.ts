export type SettingsSection = 'general' | 'model' | 'experts' | 'webSearch' | 'templates' | 'system' | 'about'

export interface SettingsWindowContext {
  section: SettingsSection
}

export type ThemePreference = 'light' | 'dark' | 'system'

export type ResolvedTheme = 'light' | 'dark'
