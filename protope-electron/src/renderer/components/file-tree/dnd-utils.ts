import type { DropPosition } from '@shared/types/file-tree'
import type { CollisionDetection } from '@dnd-kit/core'
import { pointerWithin, closestCenter } from '@dnd-kit/core'
import { ROOT_DROP_ID, joinPath, getParentPath, isDescendant, pathsEqual } from './tree-utils'

export { ROOT_DROP_ID }

/** Prefer file rows over the root drop zone when the pointer is on a row. */
export const fileTreeCollisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args)
  const rowHits = pointerHits.filter((c) => c.id !== ROOT_DROP_ID)
  if (rowHits.length > 0) return rowHits

  const rootHits = pointerHits.filter((c) => c.id === ROOT_DROP_ID)
  if (rootHits.length > 0) return rootHits

  return closestCenter(args)
}

export function getDropPosition(
  pointerY: number,
  overRect: { top: number; height: number },
  overType: 'file' | 'directory'
): DropPosition {
  const relative = (pointerY - overRect.top) / overRect.height

  if (overType === 'directory') {
    if (relative < 0.15) return 'before'
    if (relative > 0.85) return 'after'
    return 'inside'
  }

  return relative < 0.5 ? 'before' : 'after'
}

export function getPointerY(
  activatorEvent: Event | null,
  delta: { y: number } | undefined,
  fallbackY: number
): number {
  if (activatorEvent && 'clientY' in activatorEvent && delta) {
    return (activatorEvent as PointerEvent).clientY + delta.y
  }
  return fallbackY
}

export function resolveMoveDestination(
  sourcePath: string,
  overPath: string,
  overType: 'file' | 'directory',
  position: DropPosition,
  rootPath: string
): string {
  const sourceName = sourcePath.split(/[/\\]/).pop()!

  if (overPath === ROOT_DROP_ID) {
    return joinPath(rootPath, sourceName)
  }

  if (overType === 'directory' && position === 'inside') {
    return joinPath(overPath, sourceName)
  }

  const parentDir = getParentPath(overPath)
  const normalizedParent = parentDir.replace(/\\/g, '/')
  const normalizedRoot = rootPath.replace(/\\/g, '/')
  if (pathsEqual(parentDir, rootPath) || normalizedParent.startsWith(normalizedRoot)) {
    return joinPath(parentDir, sourceName)
  }

  return joinPath(rootPath, sourceName)
}

export function canDrop(sourcePath: string, destinationPath: string): boolean {
  if (pathsEqual(sourcePath, destinationPath)) return false
  if (isDescendant(sourcePath, destinationPath)) return false
  return true
}

export const ROW_HEIGHT = 28
