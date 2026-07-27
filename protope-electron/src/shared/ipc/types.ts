export interface IPCResponse<T = void> {
  success: boolean
  data?: T
  error?: string
}

export interface DemoPingResult {
  message: string
  platform: NodeJS.Platform
  timestamp: number
  electronVersion: string
}

export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
  arch: string
}
