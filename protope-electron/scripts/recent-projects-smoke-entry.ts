import path from 'path'
import { PROTOPE_PACKAGE_EXTENSION } from '@shared/constants'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

function resolveRecentDocumentPath(project: {
  documentPath?: string | null
  path: string
}): string | null {
  const candidate = project.documentPath ?? project.path
  if (!candidate) return null
  if (!candidate.toLowerCase().endsWith(PROTOPE_PACKAGE_EXTENSION)) return null
  return candidate
}

function resolveRecentDisplayName(documentPath: string, storedName?: string): string {
  const trimmed = storedName?.trim()
  if (trimmed && trimmed !== '未命名项目') return trimmed
  const base = path.basename(documentPath, PROTOPE_PACKAGE_EXTENSION).trim()
  return base || trimmed || '未命名项目'
}

assert(
  'workspace path excluded from recent',
  resolveRecentDocumentPath({
    path: '/Users/me/Library/Application Support/ProtoPE/workspaces/uuid-123',
    documentPath: null
  }) === null
)

assert(
  'protope document accepted',
  resolveRecentDocumentPath({
    path: '/Users/me/Documents/MyApp.protope',
    documentPath: '/Users/me/Documents/MyApp.protope'
  }) === '/Users/me/Documents/MyApp.protope'
)

assert(
  'unnamed project uses filename',
  resolveRecentDisplayName('/Users/me/Documents/MyApp.protope', '未命名项目') === 'MyApp'
)

assert(
  'custom name preserved',
  resolveRecentDisplayName('/Users/me/Documents/MyApp.protope', '我的产品') === '我的产品'
)

const failed = results.filter((r) => !r.pass).length
console.log('\n---')
console.log(`Total: ${results.length}, Failed: ${failed}`)
if (failed > 0) process.exit(1)
