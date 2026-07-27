import * as echarts from 'echarts'
import 'echarts-wordcloud'
import {
  PROTOPE_ECHARTS_DARK_THEME,
  PROTOPE_ECHARTS_LIGHT_THEME
} from './echartsTheme'

let themesRegistered = false

export function ensureEchartsThemes(): void {
  if (themesRegistered) return
  echarts.registerTheme('protope-light', PROTOPE_ECHARTS_LIGHT_THEME)
  echarts.registerTheme('protope-dark', PROTOPE_ECHARTS_DARK_THEME)
  themesRegistered = true
}

export function getEchartsThemeName(resolved: 'light' | 'dark'): string {
  ensureEchartsThemes()
  return resolved === 'dark' ? 'protope-dark' : 'protope-light'
}

export { echarts }
