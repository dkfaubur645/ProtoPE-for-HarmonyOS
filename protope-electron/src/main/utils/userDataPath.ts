import { app } from 'electron'
import { promises as fs } from 'fs'
import path from 'path'
import {
  APP_NAME,
  EXPERT_CHAT_DIR,
  EXPERT_CONVERSATIONS_FILENAME,
  USER_PREFERENCES_DIR
} from '@shared/constants'

/** Stable userData folder name — must stay consistent across releases. */
export const USER_DATA_DIR_NAME = APP_NAME

/** Legacy folders from earlier builds or dev runs that may hold user data. */
const LEGACY_USER_DATA_DIR_NAMES = ['protope', 'Electron', 'electron']

const USER_DATA_MARKERS = ['recent-projects.json', EXPERT_CHAT_DIR, USER_PREFERENCES_DIR] as const

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target)
    return true
  } catch {
    return false
  }
}

async function hasPersistedRendererData(dir: string): Promise<boolean> {
  const levelDbDir = path.join(dir, 'Local Storage', 'leveldb')
  if (!(await pathExists(levelDbDir))) return false

  try {
    const entries = await fs.readdir(levelDbDir)
    return entries.some(
      (entry) => !entry.endsWith('.log') && entry !== 'LOCK' && entry !== 'CURRENT'
    )
  } catch {
    return false
  }
}

async function directoryHasUserData(dir: string): Promise<boolean> {
  if (!(await pathExists(dir))) return false

  for (const marker of USER_DATA_MARKERS) {
    if (await pathExists(path.join(dir, marker))) return true
  }

  return hasPersistedRendererData(dir)
}

async function copyPathIfMissing(from: string, to: string): Promise<void> {
  if (!(await pathExists(from))) return

  const fromStat = await fs.stat(from)
  if (fromStat.isFile()) {
    if (!(await pathExists(to))) {
      await fs.copyFile(from, to)
    }
    return
  }

  if (!(await pathExists(to))) {
    await fs.cp(from, to, { recursive: true })
    return
  }

  const entries = await fs.readdir(from, { withFileTypes: true })
  for (const entry of entries) {
    const fromEntry = path.join(from, entry.name)
    const toEntry = path.join(to, entry.name)
    if (entry.isDirectory()) {
      await copyPathIfMissing(fromEntry, toEntry)
      continue
    }
    if (!(await pathExists(toEntry))) {
      await fs.copyFile(fromEntry, toEntry)
    }
  }
}

async function mergeLegacyUserData(canonicalPath: string, legacyPath: string): Promise<void> {
  if (legacyPath === canonicalPath || !(await pathExists(legacyPath))) return

  await fs.mkdir(canonicalPath, { recursive: true })

  const expertChatFrom = path.join(legacyPath, EXPERT_CHAT_DIR)
  const expertChatTo = path.join(canonicalPath, EXPERT_CHAT_DIR)
  const conversationsFrom = path.join(expertChatFrom, EXPERT_CONVERSATIONS_FILENAME)
  const conversationsTo = path.join(expertChatTo, EXPERT_CONVERSATIONS_FILENAME)

  if (await pathExists(conversationsFrom)) {
    if (!(await pathExists(conversationsTo))) {
      await copyPathIfMissing(expertChatFrom, expertChatTo)
    }
  }

  await copyPathIfMissing(
    path.join(legacyPath, USER_PREFERENCES_DIR),
    path.join(canonicalPath, USER_PREFERENCES_DIR)
  )

  if (!(await hasPersistedRendererData(canonicalPath)) && (await hasPersistedRendererData(legacyPath))) {
    await copyPathIfMissing(
      path.join(legacyPath, 'Local Storage'),
      path.join(canonicalPath, 'Local Storage')
    )
  }

  for (const marker of USER_DATA_MARKERS) {
    if (marker === EXPERT_CHAT_DIR || marker === USER_PREFERENCES_DIR) continue
    await copyPathIfMissing(path.join(legacyPath, marker), path.join(canonicalPath, marker))
  }
}

/**
 * Pin userData to a stable location so upgrades/reinstalls keep the same path.
 * Must run before `app.whenReady()` and before any code reads `userData`.
 */
export function configureUserDataPath(): string {
  const canonicalPath = path.join(app.getPath('appData'), USER_DATA_DIR_NAME)
  app.setPath('userData', canonicalPath)
  return canonicalPath
}

/**
 * Preserve user settings and expert chat when upgrading from legacy appData folders.
 */
export async function migrateLegacyUserDataIfNeeded(canonicalPath: string): Promise<void> {
  const appData = app.getPath('appData')

  if (!(await directoryHasUserData(canonicalPath))) {
    for (const legacyName of LEGACY_USER_DATA_DIR_NAMES) {
      const legacyPath = path.join(appData, legacyName)
      if (legacyPath === canonicalPath) continue
      if (!(await directoryHasUserData(legacyPath))) continue

      await fs.mkdir(canonicalPath, { recursive: true })
      await fs.cp(legacyPath, canonicalPath, {
        recursive: true,
        force: false,
        errorOnExist: false
      })
      return
    }
  }

  for (const legacyName of LEGACY_USER_DATA_DIR_NAMES) {
    await mergeLegacyUserData(canonicalPath, path.join(appData, legacyName))
  }
}
