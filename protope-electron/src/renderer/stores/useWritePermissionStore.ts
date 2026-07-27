import { create } from 'zustand'
import { notifyUser } from '@renderer/services/notification/notifyUser'

const STORAGE_KEY = 'protope:write-permission:allowed-projects'

export type WritePermissionDecision = 'once' | 'all' | 'deny'

export type WritePermissionReason = 'ai-write' | 'system-access'

export interface WritePermissionRequest {
  id: string
  projectRoot: string
  filePaths: string[]
  reason: WritePermissionReason
}

interface WritePermissionState {
  allowedProjects: string[]
  pending: WritePermissionRequest | null
  waiter: ((decision: WritePermissionDecision) => void) | null
  inFlight: Promise<WritePermissionDecision> | null

  hydrate: () => void
  isAllowed: (projectRoot: string) => boolean
  grantAllForProject: (projectRoot: string) => void
  requestWritePermission: (
    request: Omit<WritePermissionRequest, 'id'>
  ) => Promise<WritePermissionDecision>
  resolvePending: (decision: WritePermissionDecision) => void
  clearPending: () => void
}

function loadAllowedProjects(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

function saveAllowedProjects(projects: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
  } catch {
    // ignore quota errors
  }
}

export const useWritePermissionStore = create<WritePermissionState>((set, get) => ({
  allowedProjects: loadAllowedProjects(),
  pending: null,
  waiter: null,
  inFlight: null,

  hydrate: () => set({ allowedProjects: loadAllowedProjects() }),

  isAllowed: (projectRoot) => get().allowedProjects.includes(projectRoot),

  grantAllForProject: (projectRoot) => {
    const next = Array.from(new Set([...get().allowedProjects, projectRoot]))
    saveAllowedProjects(next)
    set({ allowedProjects: next })
  },

  requestWritePermission: (request) => {
    const existing = get().inFlight
    if (existing) {
      const { pending } = get()
      if (pending && pending.projectRoot === request.projectRoot) {
        const mergedPaths = Array.from(new Set([...pending.filePaths, ...request.filePaths]))
        set({ pending: { ...pending, filePaths: mergedPaths } })
      }
      return existing
    }

    const promise = new Promise<WritePermissionDecision>((resolve) => {
      const id = crypto.randomUUID()
      set({
        pending: { ...request, id },
        waiter: resolve
      })
      notifyUser(
        '需要写入权限',
        `${request.filePaths.length} 个文件等待授权`
      )
    }).finally(() => {
      set({ inFlight: null })
    })

    set({ inFlight: promise })
    return promise
  },

  resolvePending: (decision) => {
    const { waiter, pending } = get()
    if (!waiter || !pending) return
    set({ pending: null, waiter: null })
    waiter(decision)
  },

  clearPending: () => {
    const { waiter } = get()
    if (waiter) waiter('deny')
    set({ pending: null, waiter: null, inFlight: null })
  }
}))
