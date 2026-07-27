import { rm, stat } from 'node:fs/promises'
import { resolve } from 'node:path'

const outDir = resolve(process.cwd(), 'out')
const maxAttempts = 8
const retryableCodes = new Set(['ENOTEMPTY', 'EBUSY', 'EPERM', 'ENOTDIR', 'EEXIST'])

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
      return false
    }
    throw err
  }
}

async function cleanOutDir() {
  if (!(await exists(outDir))) return

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await rm(outDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 })
      if (!(await exists(outDir))) return
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : ''
      if (!retryableCodes.has(code) || attempt === maxAttempts) throw err
    }

    await sleep(120 * attempt)
  }

  if (await exists(outDir)) {
    throw new Error(`无法清理构建输出目录：${outDir}`)
  }
}

await cleanOutDir()
