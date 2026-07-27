import { promises as fs } from 'fs'
import path from 'path'
import { USER_PREFERENCES_DIR } from '@shared/constants'

function toFileName(key: string): string {
  return `${key.replace(/[^a-zA-Z0-9._-]/g, '_')}.json`
}

export class UserPreferencesService {
  private preferencesDir: string

  constructor(userDataPath: string) {
    this.preferencesDir = path.join(userDataPath, USER_PREFERENCES_DIR)
  }

  private filePath(key: string): string {
    return path.join(this.preferencesDir, toFileName(key))
  }

  async get(key: string): Promise<string | null> {
    try {
      return await fs.readFile(this.filePath(key), 'utf-8')
    } catch {
      return null
    }
  }

  async set(key: string, value: string): Promise<void> {
    await fs.mkdir(this.preferencesDir, { recursive: true })
    await fs.writeFile(this.filePath(key), value, 'utf-8')
  }

  async remove(key: string): Promise<void> {
    try {
      await fs.unlink(this.filePath(key))
    } catch {
      // ignore missing file
    }
  }
}

let userPreferencesServiceInstance: UserPreferencesService | null = null

export function initUserPreferencesService(userDataPath: string): UserPreferencesService {
  userPreferencesServiceInstance = new UserPreferencesService(userDataPath)
  return userPreferencesServiceInstance
}

export function getUserPreferencesService(): UserPreferencesService {
  if (!userPreferencesServiceInstance) {
    throw new Error('UserPreferencesService not initialized')
  }
  return userPreferencesServiceInstance
}
