import { app } from 'electron'
import path from 'path'

export function getAppIconPath(): string {
  const iconRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'icon')
    : path.join(app.getAppPath(), 'icon')

  if (process.platform === 'darwin') {
    return path.join(iconRoot, 'macos', 'AppIcon.icns')
  }

  return path.join(iconRoot, 'Appicon.ico')
}

export function getTrayIconPath(): string {
  const iconRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'icon')
    : path.join(app.getAppPath(), 'icon')

  if (process.platform === 'darwin') {
    return path.join(iconRoot, 'iconTemplate.png')
  }

  return path.join(iconRoot, 'iconTemplate.ico')
}
